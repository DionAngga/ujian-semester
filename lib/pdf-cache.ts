import { listFolderPdfs } from "./drive";
import { getSettings, saveSettings, type DriveFile } from "./settings";

export async function syncFolder(folderId: string) {
  const remote = await listFolderPdfs(folderId, true);
  if (!remote.length) {
    throw new Error("Folder itu tidak berisi PDF. Bagikan PDF di folder, lalu sinkronkan lagi.");
  }

  const settings = await getSettings();
  const known = new Map(settings.files.map((file) => [file.id, file]));
  const files: DriveFile[] = remote.map((item) => ({
    id: item.id,
    name: item.name,
    pageCount: known.get(item.id)?.pageCount ?? 0,
  }));

  const keep = new Set(files.map((file) => file.id));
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
    refreshing = syncFolder(folderId)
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
