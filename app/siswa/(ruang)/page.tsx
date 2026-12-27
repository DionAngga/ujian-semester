import type { Metadata } from "next";
import { StudentPdfReader } from "@/components/StudentPdfReader";
import { refreshFolder } from "@/lib/pdf-cache";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Siswa" };

export const dynamic = "force-dynamic";

export default async function SiswaPage() {
  const current = await getSettings();
  const { settings } = await refreshFolder(current.driveFolderId);
  const hidden = new Set(settings.hiddenIds);
  const files = settings.files.filter((file) => !hidden.has(file.id));

  return (
    <div>
      <p className="text-xs uppercase tracking-[0.16em] text-moss">Dasbor</p>
      <h1 className="mt-2 font-serif text-3xl sm:text-4xl lg:text-5xl">Bank soal</h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink/70 sm:text-base">
        Baca PDF soal langsung di ruang siswa. Sumber berkas mengikuti halaman utama.
      </p>
      <StudentPdfReader files={files} />
    </div>
  );
}
