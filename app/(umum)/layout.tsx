import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { getSession } from "@/lib/auth";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function UmumLayout({ children }: { children: React.ReactNode }) {
  const [session, settings] = await Promise.all([getSession(), getSettings()]);

  return (
    <>
      <SiteHeader title={settings.title} schoolName={settings.schoolName} role={session?.role ?? null} />
      <main className="mx-auto w-full max-w-6xl px-4 pb-16 pt-6 sm:px-6 sm:pt-8">{children}</main>
      <SiteFooter folderId={settings.driveFolderId} />
    </>
  );
}
