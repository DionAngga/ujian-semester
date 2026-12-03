import { redirect } from "next/navigation";
import { GuruPanel } from "@/components/GuruPanel";
import { getSession, readAuth } from "@/lib/auth";
import { refreshFolder } from "@/lib/pdf-cache";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function GuruPage() {
  const session = await getSession();
  if (!session || session.role !== "guru") redirect(session?.role === "siswa" ? "/siswa" : "/guru/login");
  const current = await getSettings();
  const [{ settings }, auth] = await Promise.all([refreshFolder(current.driveFolderId), readAuth()]);
  return <GuruPanel settings={settings} username={auth.username} passwordChanged={auth.passwordChanged} />;
}
