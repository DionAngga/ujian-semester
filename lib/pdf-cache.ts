import { createReadStream } from "fs";
import fs from "fs/promises";
import path from "path";
import { Readable } from "stream";
import { dataPath } from "./data-path";
import { countPdfPages, downloadDrivePdf, fetchDriveRange } from "./drive";
import { isSafeId } from "./materi";
import { getSettings, saveSettings, type DriveFile } from "./settings";

const downloads = new Map<string, Promise<string>>();

export function cachePath(fileId: string) {
  if (!isSafeId(fileId)) throw new Error("ID berkas tidak valid.");
  return dataPath("cache", `${fileId}.pdf`);
}

let listed: { at: number; folderId: string; ids: Set<string> } | null = null;

export async function isFileAllowed(fileId: string) {
  if (!isSafeId(fileId)) return false;
  const settings = await getSettings();
  if (settings.hiddenIds.includes(fileId)) return false;
  if (settings.files.some((file) => file.id === fileId)) return true;
  const fresh = listed && listed.folderId === settings.driveFolderId && Date.now() - listed.at < 60_000;
  if (!fresh) {
    try {
      const { listPublicPdfFiles } = await import("./drive");
      const remote = await listPublicPdfFiles(settings.driveFolderId);
      listed = { at: Date.now(), folderId: settings.driveFolderId, ids: new Set(remote.map((file) => file.id)) };
    } catch {
      return false;
    }
  }
  return listed?.ids.has(fileId) ?? false;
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

async function cacheFilePageCount(fileId: string, fallback: number, force: boolean) {
  const target = cachePath(fileId);
  let cached = false;
  try {
    await fs.access(target);
    cached = true;
  } catch {
    cached = false;
  }
  if (cached && !force) {
    if (fallback) return fallback;
    const buffer = await fs.readFile(target);
    return countPdfPages(buffer) || fallback;
  }
  const buffer = await downloadDrivePdf(fileId);
  const pageCount = countPdfPages(buffer) || fallback;
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, buffer);
  return pageCount;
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
  const downloadFiles = !process.env.VERCEL;

  for (const item of remote) {
    const previous = known.get(item.id);
    let pageCount = previous?.pageCount ?? 0;
    if (downloadFiles) {
      try {
        pageCount = await cacheFilePageCount(item.id, pageCount, force);
      } catch {
        pageCount = previous?.pageCount ?? 0;
      }
    }
    files.push({ id: item.id, name: item.name, pageCount });
  }

  const keep = new Set(files.map((file) => file.id));
  listed = { at: Date.now(), folderId, ids: keep };
  if (!process.env.VERCEL) {
    const dir = dataPath("cache");
    const existing = await fs.readdir(dir).catch(() => [] as string[]);
    for (const name of existing) {
      if (!name.endsWith(".pdf")) continue;
      const id = name.slice(0, -4);
      if (!keep.has(id)) {
        await fs.unlink(path.join(dir, name)).catch(() => undefined);
      }
    }
  }

  const next = {
    ...settings,
    driveFolderId: folderId,
    syncedFolderId: folderId,
    hiddenIds: settings.hiddenIds.filter((id) => keep.has(id)),
    files,
    lastSync: new Date().toISOString(),
  };
  try {
    return await saveSettings(next);
  } catch {
    return next;
  }
}

let refreshing: Promise<{ settings: Awaited<ReturnType<typeof syncFolder>>; warning: string }> | null = null;

export async function refreshFolder(folderId: string) {
  if (!refreshing) {
    refreshing = syncFolder(folderId, false)
      .then((settings) => ({ settings, warning: "" }))
      .catch(async (error: unknown) => {
        const settings = await getSettings();
        const raw = error instanceof Error ? error.message : "Folder Google Drive tidak bisa dibaca.";
        const warning = raw.includes("ENOENT") || raw.includes("/var/task") ? "Penyimpanan server tidak bisa ditulis." : raw;
        return { settings, warning };
      })
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

function limitedRange(header: string) {
  const match = /^bytes=(\d+)-(\d*)$/.exec(header.trim());
  if (!match) return "bytes=0-1048575";
  const start = Number(match[1]);
  const maxEnd = start + 2 * 1024 * 1024 - 1;
  const end = match[2] ? Math.min(Number(match[2]), maxEnd) : maxEnd;
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return "bytes=0-1048575";
  return `bytes=${start}-${end}`;
}

export async function proxyPdf(fileId: string, request: Request) {
  const range = request.headers.get("range");
  const upstream = await fetchDriveRange(fileId, range ? limitedRange(range) : undefined);
  if (!upstream.ok && upstream.status !== 206) {
    throw new Error("PDF dari Google Drive tidak bisa dibuka.");
  }
  const headers = new Headers({
    "Content-Type": "application/pdf",
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=3600",
  });
  const length = upstream.headers.get("content-length");
  const contentRange = upstream.headers.get("content-range");
  if (length) headers.set("Content-Length", length);
  if (contentRange) headers.set("Content-Range", contentRange);
  return new Response(upstream.body, { status: upstream.status, headers });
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
