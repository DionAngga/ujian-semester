export const DEFAULT_FOLDER_ID = "1_PoJVf4rv9tB3wHGxnWc4R-aY1RoKqPL";

export const DEFAULT_FILE = {
  id: "1ug06XZJ3yzW_Vgbegg7wDuU3-aRCOs6x",
  name: "KUMPULAN-SOAL-UN-MAT-SMP-2010-2018-per-Materi.pdf",
  pageCount: 67,
};

export function parseFolderId(input: string) {
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]+$/.test(trimmed)) return trimmed;
  const match = trimmed.match(/folders\/([a-zA-Z0-9_-]+)/);
  return match?.[1] ?? null;
}

export function isSafeId(id: string) {
  return /^[a-zA-Z0-9_-]+$/.test(id);
}

export function displayName(fileName: string) {
  return fileName.replace(/\.pdf$/i, "").replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
}
