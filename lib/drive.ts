import { DEFAULT_FOLDER_ID } from "./materi";

export type RemoteFile = {
  id: string;
  name: string;
};

function decodeHtml(value: string) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

export async function listPublicPdfFiles(folderId: string): Promise<RemoteFile[]> {
  const response = await fetch(`https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(folderId)}`, {
    cache: "no-store",
    headers: { "User-Agent": "Mozilla/5.0 (compatible; BankSoal/1.0)" },
    signal: AbortSignal.timeout(30000),
  });

  if (!response.ok) {
    throw new Error("Folder Google Drive tidak dapat dibuka.");
  }

  const html = await response.text();
  if (!html.includes("flip-entry") && !html.includes(folderId)) {
    throw new Error("Folder Google Drive tidak terbaca. Pastikan folder dibagikan untuk siapa saja yang punya tautan.");
  }

  const files: RemoteFile[] = [];
  const pattern = /id="entry-([a-zA-Z0-9_-]+)"[\s\S]*?<div class="flip-entry-title">([^<]*)<\/div>/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(html))) {
    const name = decodeHtml(match[2]).trim();
    if (name.toLowerCase().endsWith(".pdf")) {
      files.push({ id: match[1], name });
    }
  }

  if (!files.length && folderId === DEFAULT_FOLDER_ID) {
    throw new Error("Tidak ada PDF di folder Google Drive.");
  }

  return files;
}

export async function downloadDrivePdf(fileId: string) {
  const first = await fetch(`https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`, {
    redirect: "follow",
    cache: "no-store",
    signal: AbortSignal.timeout(120000),
    headers: { "User-Agent": "Mozilla/5.0 (compatible; BankSoal/1.0)" },
  });

  let buffer = Buffer.from(await first.arrayBuffer());
  if (isPdf(buffer)) return buffer;

  const html = buffer.toString("utf8");
  const confirm =
    html.match(/confirm=([0-9A-Za-z_-]+)/)?.[1] ??
    html.match(/name="confirm"\s+value="([^"]+)"/)?.[1];

  if (!confirm) {
    throw new Error("Berkas dari Google Drive bukan PDF atau tidak bisa diunduh.");
  }

  const second = await fetch(
    `https://drive.google.com/uc?export=download&confirm=${confirm}&id=${encodeURIComponent(fileId)}`,
    {
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(120000),
      headers: { "User-Agent": "Mozilla/5.0 (compatible; BankSoal/1.0)" },
    },
  );
  buffer = Buffer.from(await second.arrayBuffer());
  if (!isPdf(buffer)) {
    throw new Error("Berkas dari Google Drive bukan PDF.");
  }
  return buffer;
}

export function driveDownloadUrl(fileId: string) {
  return `https://drive.usercontent.google.com/download?id=${encodeURIComponent(fileId)}&export=download`;
}

export async function fetchDriveRange(fileId: string, range?: string) {
  const headers: Record<string, string> = { "User-Agent": "Mozilla/5.0" };
  if (range) headers.Range = range;
  return fetch(driveDownloadUrl(fileId), {
    headers,
    redirect: "follow",
    cache: "no-store",
    signal: AbortSignal.timeout(60_000),
  });
}

function isPdf(buffer: Buffer) {
  return buffer.subarray(0, 5).toString("utf8") === "%PDF-";
}

export function countPdfPages(buffer: Buffer) {
  const text = buffer.toString("latin1");
  return text.match(/\/Type\s*\/Page(?!s)/g)?.length ?? 0;
}
