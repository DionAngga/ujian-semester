import Link from "next/link";
import type { Metadata } from "next";
import { GuruPanel } from "@/components/GuruPanel";
import { getSession } from "@/lib/auth";
import { refreshFolder } from "@/lib/pdf-cache";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Pengaturan bank soal" };

export const dynamic = "force-dynamic";

export default async function PengaturanGuruPage() {
  const current = await getSettings();
  const [{ settings }, session] = await Promise.all([refreshFolder(current.driveFolderId), getSession()]);

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pb-16 pt-6 sm:px-6 sm:pt-8">
      <Link href="/guru" className="text-sm text-moss">
        ← Dashboard pantauan
      </Link>
      <div className="mt-4">
        <GuruPanel settings={settings} username={session?.name ?? "Guru"} />
      </div>
    </main>
  );
}
