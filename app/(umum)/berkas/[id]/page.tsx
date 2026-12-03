import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { PdfViewer } from "@/components/PdfViewer";
import { displayName, isSafeId } from "@/lib/materi";
import { refreshFolder } from "@/lib/pdf-cache";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const current = await getSettings();
  const { settings } = await refreshFolder(current.driveFolderId);
  const file = settings.files.find((item) => item.id === id);
  return { title: file ? displayName(file.name) : "Berkas" };
}

export default async function BerkasPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isSafeId(id)) notFound();
  const current = await getSettings();
  const { settings } = await refreshFolder(current.driveFolderId);
  const file = settings.files.find((item) => item.id === id);
  if (!file) notFound();

  if (settings.hiddenIds.includes(file.id)) {
    return (
      <div className="mx-auto max-w-xl">
        <h1 className="font-serif text-4xl">Soal disembunyikan</h1>
        <p className="mt-3 text-ink/70">Guru menyembunyikan {displayName(file.name)}. Siswa tidak bisa membukanya.</p>
        <Link href="/" className="mt-6 inline-block text-moss underline">
          Kembali ke daftar
        </Link>
      </div>
    );
  }

  const others = settings.files.filter((item) => item.id !== file.id && !settings.hiddenIds.includes(item.id));

  return (
    <article>
      <Link href="/" className="text-sm text-moss">
        ← Semua soal
      </Link>
      <p className="mt-4 text-xs uppercase tracking-[0.16em] text-moss">PDF utuh</p>
      <h1 className="mt-2 font-serif text-4xl sm:text-5xl">{displayName(file.name)}</h1>
      <p className="mt-3 text-sm text-ink/70">
        {file.pageCount ? `${file.pageCount} halaman` : "Seluruh berkas"} · {file.name}
      </p>
      <div className="mt-6">
        <PdfViewer fileId={file.id} start={1} end={file.pageCount} />
      </div>
      {others.length > 0 ? (
        <div className="mt-8">
          <p className="text-sm text-ink/60">Soal lain</p>
          <ul className="mt-3 flex flex-col gap-2">
            {others.map((item) => (
              <li key={item.id}>
                <Link href={`/berkas/${item.id}`} className="text-moss underline">
                  {displayName(item.name)}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </article>
  );
}
