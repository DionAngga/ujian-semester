import { googleConfig } from "./config";
import { googleFetch, googleJson } from "./google";

const DRIVE = "https://www.googleapis.com/drive/v3/files";

export type DrivePdf = {
  id: string;
  name: string;
};

type ListedFile = {
  id: string;
  name: string;
  mimeType?: string;
};

type ListingCache = { at: number; folderId: string; files: DrivePdf[] };

const store = globalThis as typeof globalThis & { __bankSoalFolderCache?: ListingCache | undefined };

const LIST_TTL_MS = 15_000;

export function invalidateFolderCache() {
  store.__bankSoalFolderCache = undefined;
}

export async function listFolderPdfs(folderId = googleConfig().driveFolderId, force = false): Promise<DrivePdf[]> {
  const cached = store.__bankSoalFolderCache;
  if (!force && cached && cached.folderId === folderId && Date.now() - cached.at < LIST_TTL_MS) {
    return cached.files;
  }

  const files: DrivePdf[] = [];
  let pageToken = "";
  do {
    const params = new URLSearchParams({
      q: `'${folderId}' in parents and trashed = false`,
      fields: "nextPageToken,files(id,name,mimeType)",
      pageSize: "1000",
      supportsAllDrives: "true",
      includeItemsFromAllDrives: "true",
    });
    if (pageToken) params.set("pageToken", pageToken);
    const data = await googleJson<{ files?: ListedFile[]; nextPageToken?: string }>(`${DRIVE}?${params.toString()}`);
    for (const item of data.files ?? []) {
      const isPdf = item.mimeType === "application/pdf" || item.name.toLowerCase().endsWith(".pdf");
      if (isPdf && item.id && item.name) files.push({ id: item.id, name: item.name });
    }
    pageToken = data.nextPageToken ?? "";
  } while (pageToken);

  files.sort((a, b) => a.name.localeCompare(b.name, "id", { numeric: true }));
  store.__bankSoalFolderCache = { at: Date.now(), folderId, files };
  return files;
}

export async function fileInFolder(fileId: string) {
  const { driveFolderId } = googleConfig();
  try {
    const files = await listFolderPdfs(driveFolderId);
    return files.find((file) => file.id === fileId) ?? null;
  } catch {
    return null;
  }
}

export async function getDrivePdfMeta(fileId: string) {
  const params = new URLSearchParams({ fields: "id,name,mimeType,size", supportsAllDrives: "true" });
  return googleJson<{ id: string; name: string; mimeType: string; size?: string }>(
    `${DRIVE}/${encodeURIComponent(fileId)}?${params.toString()}`,
  );
}

export function parseRange(header: string | null, size: number) {
  if (!header) return null;
  const match = /^bytes=(\d+)-(\d*)$/.exec(header.trim());
  if (!match) return { invalid: true as const };
  const start = Number(match[1]);
  const end = match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  if (!Number.isFinite(start) || !Number.isFinite(end) || start >= size || end < start) {
    return { invalid: true as const };
  }
  return { start, end };
}

export async function downloadDriveRange(fileId: string, range: { start: number; end: number }) {
  const params = new URLSearchParams({ alt: "media", supportsAllDrives: "true" });
  const response = await googleFetch(`${DRIVE}/${encodeURIComponent(fileId)}?${params.toString()}`, {
    headers: { Range: `bytes=${range.start}-${range.end}` },
  });
  if (response.status !== 200 && response.status !== 206) {
    throw new Error(`Berkas PDF tidak bisa diambil dari Google Drive (HTTP ${response.status}).`);
  }
  const wanted = range.end - range.start + 1;

  if (response.status === 206) {
    const body = boundedStream(response.body, wanted);
    if (!body) throw new Error("Berkas PDF kosong.");
    return { body, length: wanted };
  }

  // Drive terkadang mengabaikan header Range dan mengirim 200 berisi berkas penuh.
  if (range.start === 0) {
    const body = boundedStream(response.body, wanted);
    if (!body) throw new Error("Berkas PDF kosong.");
    return { body, length: wanted };
  }

  if (!response.body) {
    const buffer = Buffer.from(await response.arrayBuffer());
    const sliced = buffer.subarray(range.start, range.end + 1);
    const body = new Response(sliced).body;
    if (!body) throw new Error("Berkas PDF kosong.");
    return { body, length: sliced.length };
  }

  const reader = response.body.getReader();
  let skipped = 0;
  const skip = range.start;
  let cancelled = false;

  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) {
            controller.close();
            return;
          }
          if (skipped + value.length <= skip) {
            skipped += value.length;
            continue;
          }
          let chunk = value;
          if (skipped < skip) {
            chunk = value.subarray(skip - skipped);
            skipped = skip;
          } else {
            skipped += value.length;
          }
          controller.enqueue(chunk);
          return;
        }
      } catch (error) {
        if (!cancelled) controller.error(error);
      }
    },
    cancel() {
      cancelled = true;
      void reader.cancel().catch(() => undefined);
    },
  });

  return { body: stream, length: wanted };
}

function boundedStream(source: ReadableStream<Uint8Array> | null, maxBytes: number) {
  if (!source) return null;
  const reader = source.getReader();
  let sent = 0;
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (sent >= maxBytes) {
        controller.close();
        void reader.cancel().catch(() => undefined);
        return;
      }
      try {
        const { done, value } = await reader.read();
        if (done) {
          controller.close();
          return;
        }
        const remaining = maxBytes - sent;
        if (value.length > remaining) {
          controller.enqueue(value.subarray(0, remaining));
          sent = maxBytes;
          controller.close();
          void reader.cancel().catch(() => undefined);
          return;
        }
        sent += value.length;
        controller.enqueue(value);
      } catch (error) {
        controller.error(error);
      }
    },
    cancel() {
      void reader.cancel().catch(() => undefined);
    },
  });
}
