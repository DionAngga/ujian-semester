import { createReadStream } from "fs";
import fs from "fs/promises";
import path from "path";
import { Readable } from "stream";
import { countPdfPages, downloadDrivePdf } from "./drive";
import { isSafeId } from "./materi";
import { getSettings, saveSettings, type DriveFile } from "./settings";

const downloads = new Map<string, Promise<string>>();

export function cachePath(fileId: string) {
  if (!isSafeId(fileId)) throw new Error("ID berkas tidak valid.");
  return path.join(process.cwd(), "data", "cache", `${fileId}.pdf`);
}

export async function isFileAllowed(fileId: string) {
  if (!isSafeId(fileId)) return false;
  const settings = await getSettings();
  return settings.files.some((file) => file.id === fileId);
}

export async function ensurePdf(fileId: string) {
  if (!isSafeId(fileId)) throw new Error("ID berkas tidak valid.");
  const target = cachePath(fileId);
  try {
    await fs.access(target);
    return target;
  } catch {
    const pending = downloads.get(fileId);
    if (pending) return pending;
    const job = downloadToCache(fileId).finally(() => downloads.delete(fileId));
    downloads.set(fileId, job);
    return job;
  }
}

async function downloadToCache(fileId: string) {
  const buffer = await downloadDrivePdf(fileId);
  const target = cachePath(fileId);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, buffer);
  return target;
}

export async function syncFolder(folderId: string, force = true) {
  const { listPublicPdfFiles } = await import("./drive");
  const remote = await listPublicPdfFiles(folderId);
  if (!remote.length) {
    throw new Error("Folder itu tidak berisi PDF. Bagikan PDF di folder, lalu sinkronkan lagi.");
  }

  const settings = await getSettings();
  const known = new Map(settings.files.map((file) => [file.id, file]));
  const files: DriveFile[] = [];

  for (const item of remote) {
    const target = cachePath(item.id);
    const previous = known.get(item.id);
    let cached = false;
    try {
      await fs.access(target);
      cached = true;
    } catch {
      cached = false;
    }

    let pageCount = previous?.pageCount ?? 0;
    if (force || !cached) {
      const buffer = await downloadDrivePdf(item.id);
      pageCount = countPdfPages(buffer) || pageCount;
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.writeFile(target, buffer);
    } else if (!pageCount) {
      const buffer = await fs.readFile(target);
      pageCount = countPdfPages(buffer);
    }

    files.push({ id: item.id, name: item.name, pageCount });
  }

  const keep = new Set(files.map((file) => file.id));
  const dir = path.join(process.cwd(), "data", "cache");
  const existing = await fs.readdir(dir).catch(() => [] as string[]);
  for (const name of existing) {
    if (!name.endsWith(".pdf")) continue;
    const id = name.slice(0, -4);
    if (!keep.has(id)) {
      await fs.unlink(path.join(dir, name)).catch(() => undefined);
    }
  }

  return saveSettings({
    ...settings,
    driveFolderId: folderId,
    syncedFolderId: folderId,
    hiddenIds: settings.hiddenIds.filter((id) => keep.has(id)),
    files,
    lastSync: new Date().toISOString(),
  });
}

let refreshing: Promise<{ settings: Awaited<ReturnType<typeof syncFolder>>; warning: string }> | null = null;

export async function refreshFolder(folderId: string) {
  if (!refreshing) {
    refreshing = syncFolder(folderId, false)
      .then((settings) => ({ settings, warning: "" }))
      .catch(async (error: unknown) => {
        const settings = await getSettings();
        const warning = error instanceof Error ? error.message : "Folder Google Drive tidak bisa dibaca.";
        return { settings, warning };
      })
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

export function pdfResponse(filePath: string, request: Request, downloadName?: string) {
  return fs.stat(filePath).then((info) => {
    const size = info.size;
    const range = request.headers.get("range");
    const disposition = downloadName
      ? `attachment; filename="${downloadName.replace(/"/g, "")}"`
      : "inline";

    if (range) {
      const match = /bytes=(\d+)-(\d*)/.exec(range);
      if (!match) return new Response("Rentang tidak valid.", { status: 416 });
      const start = Number(match[1]);
      const end = match[2] ? Number(match[2]) : size - 1;
      if (start >= size || end >= size || start > end) {
        return new Response(null, {
          status: 416,
          headers: { "Content-Range": `bytes */${size}` },
        });
      }
      return streamRange(filePath, start, end, size, 206, disposition);
    }

    return streamRange(filePath, 0, size - 1, size, 200, disposition);
  });
}

function streamRange(filePath: string, start: number, end: number, size: number, status: number, disposition: string) {
  const nodeStream = createReadStream(filePath, { start, end });
  const webStream = Readable.toWeb(nodeStream) as ReadableStream;
  const headers = new Headers({
    "Content-Type": "application/pdf",
    "Accept-Ranges": "bytes",
    "Content-Length": String(end - start + 1),
    "Cache-Control": "private, max-age=3600",
    "Content-Disposition": disposition,
  });
  if (status === 206) headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
  return new Response(webStream, { status, headers });
}
