export function isSafeId(id: string) {
  return /^[a-zA-Z0-9_-]{5,120}$/.test(id);
}

export function parseFolderId(input: string) {
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]+$/.test(trimmed)) return trimmed;
  const match = trimmed.match(/folders\/([a-zA-Z0-9_-]+)/);
  return match?.[1] ?? null;
}

export function displayName(fileName: string) {
  return fileName
    .replace(/\.pdf$/i, "")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
