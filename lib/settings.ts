import fs from "fs/promises";
import path from "path";
import { dataPath } from "./data-path";
import { isSafeId } from "./materi";

export type DriveFile = {
  id: string;
  name: string;
  pageCount: number;
};

export type Settings = {
  title: string;
  schoolName: string;
  announcement: string;
  driveFolderId: string;
  syncedFolderId: string | null;
  hiddenIds: string[];
  files: DriveFile[];
  lastSync: string | null;
};

const SETTINGS_PATH = dataPath("settings.json");

const ENV_FOLDER_ID = (process.env.DRIVE_FOLDER_ID ?? "").trim();

export function defaultSettings(): Settings {
  return {
    title: "Bank Soal Matematika SMP",
    schoolName: "",
    announcement: "",
    driveFolderId: isSafeId(ENV_FOLDER_ID) ? ENV_FOLDER_ID : "",
    syncedFolderId: null,
    hiddenIds: [],
    files: [],
    lastSync: null,
  };
}

let chain: Promise<unknown> = Promise.resolve();

function locked<T>(fn: () => Promise<T>): Promise<T> {
  const run = chain.then(fn, fn);
  chain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

function sanitize(input: Partial<Settings> | null): Settings {
  const base = defaultSettings();
  if (!input || typeof input !== "object") return base;
  const files = Array.isArray(input.files)
    ? input.files.filter(
        (file): file is DriveFile =>
          !!file &&
          typeof file.id === "string" &&
          isSafeId(file.id) &&
          typeof file.name === "string" &&
          typeof file.pageCount === "number",
      )
    : base.files;

  return {
    title: cleanText(input.title, 80) || base.title,
    schoolName: cleanText(input.schoolName, 80),
    announcement: cleanText(input.announcement, 400),
    driveFolderId: typeof input.driveFolderId === "string" && isSafeId(input.driveFolderId) ? input.driveFolderId : base.driveFolderId,
    syncedFolderId: typeof input.syncedFolderId === "string" && isSafeId(input.syncedFolderId) ? input.syncedFolderId : null,
    hiddenIds: Array.isArray(input.hiddenIds)
      ? input.hiddenIds.filter((id): id is string => typeof id === "string" && isSafeId(id))
      : [],
    files: files.length ? files : base.files,
    lastSync: typeof input.lastSync === "string" ? input.lastSync : null,
  };
}

function cleanText(value: unknown, max: number) {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, max);
}

export async function getSettings() {
  return locked(async () => {
    try {
      const raw = await fs.readFile(SETTINGS_PATH, "utf8");
      return sanitize(JSON.parse(raw) as Partial<Settings>);
    } catch {
      return defaultSettings();
    }
  });
}

export async function saveSettings(next: Settings) {
  const clean = sanitize(next);
  return locked(async () => {
    await fs.mkdir(path.dirname(SETTINGS_PATH), { recursive: true });
    await fs.writeFile(SETTINGS_PATH, JSON.stringify(clean, null, 2), "utf8");
    return clean;
  });
}

export async function updateSettings(patch: Partial<Settings>) {
  const current = await getSettings();
  return saveSettings({ ...current, ...patch });
}
