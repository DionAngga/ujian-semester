import { SoalList } from "@/components/SoalList";
import { refreshFolder } from "@/lib/pdf-cache";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const current = await getSettings();
  const { settings, warning } = await refreshFolder(current.driveFolderId);
  const hidden = new Set(settings.hiddenIds);
  const files = settings.files.filter((file) => !hidden.has(file.id));

  return <SoalList files={files} announcement={settings.announcement} warning={warning} />;
}
