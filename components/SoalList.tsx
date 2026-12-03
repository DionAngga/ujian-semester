"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { displayName } from "@/lib/materi";
import type { DriveFile } from "@/lib/settings";

export function SoalList({
  files,
  announcement,
  warning,
}: {
  files: DriveFile[];
  announcement: string;
  warning: string;
}) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return files;
    return files.filter((file) => displayName(file.name).toLowerCase().includes(needle) || file.name.toLowerCase().includes(needle));
  }, [files, query]);

  return (
    <div>
      {announcement ? (
        <p className="mb-6 rounded-2xl border border-clay/30 bg-white px-4 py-3 text-sm text-clay">{announcement}</p>
      ) : null}
      {warning ? (
        <p className="mb-6 rounded-2xl border border-clay/30 bg-white px-4 py-3 text-sm text-clay">
          Daftar terakhir dipakai karena folder Drive belum bisa dibaca: {warning}
        </p>
      ) : null}

      <div className="max-w-3xl">
        <p className="text-xs uppercase tracking-[0.18em] text-moss">Bank soal</p>
        <h1 className="mt-3 font-serif text-3xl leading-tight text-ink sm:text-5xl lg:text-6xl">
          Satu berkas,
          <span className="block italic text-moss">satu PDF utuh.</span>
        </h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-ink/75 sm:text-lg">
          {files.length} PDF dari Google Drive. Soal baru yang ditaruh di folder yang sama langsung masuk ke daftar ini.
        </p>
      </div>

      <label className="mt-8 block max-w-xl">
        <span className="sr-only">Cari soal</span>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Cari nama berkas"
          className="w-full rounded-full border border-line bg-card px-5 py-3 outline-none ring-moss placeholder:text-ink/35 focus:ring-2"
        />
      </label>

      {filtered.length === 0 ? (
        <p className="mt-10 text-ink/60">{files.length === 0 ? "Belum ada PDF di folder Drive." : "Tidak ada berkas yang cocok."}</p>
      ) : (
        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          {filtered.map((file) => (
            <li key={file.id}>
              <Link
                href={`/berkas/${file.id}`}
                className="flex h-full flex-col rounded-3xl border border-line bg-card p-5 transition hover:-translate-y-0.5 hover:border-moss"
              >
                <span className="text-xs uppercase tracking-[0.14em] text-moss">PDF</span>
                <span className="mt-3 font-serif text-2xl leading-tight text-ink">{displayName(file.name)}</span>
                <span className="mt-4 text-sm text-ink/60">{file.pageCount ? `${file.pageCount} halaman` : "Seluruh berkas"}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
