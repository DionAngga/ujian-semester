"use client";

import { useState } from "react";
import { displayName } from "@/lib/materi";
import type { DriveFile } from "@/lib/settings";

export function StudentPdfReader({ files }: { files: DriveFile[] }) {
  const [selectedId, setSelectedId] = useState(files[0]?.id ?? "");
  const selectedFile = files.find((file) => file.id === selectedId) ?? files[0];

  if (!selectedFile) {
    return (
      <p className="mt-6 rounded-3xl border border-line bg-card px-5 py-6 text-sm text-ink/60">
        Belum ada PDF yang tersedia untuk siswa.
      </p>
    );
  }

  return (
    <section className="mt-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs uppercase tracking-[0.16em] text-moss">PDF soal</p>
          <h2 className="mt-1 break-words font-serif text-2xl sm:text-3xl">{displayName(selectedFile.name)}</h2>
          <p className="mt-1 text-sm text-ink/60">
            {selectedFile.pageCount ? `${selectedFile.pageCount} halaman` : "PDF utuh"} · Gulir untuk membaca seluruh halaman.
          </p>
        </div>
        {files.length > 1 ? (
          <label className="block w-full sm:max-w-sm">
            <span className="mb-1 block text-sm text-ink/70">Pilih PDF</span>
            <select
              value={selectedFile.id}
              onChange={(event) => setSelectedId(event.target.value)}
              className="min-h-11 w-full rounded-2xl border border-line bg-card px-4 py-2 outline-none ring-moss focus:ring-2"
            >
              {files.map((file) => (
                <option key={file.id} value={file.id}>
                  {displayName(file.name)}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>
      <iframe
        key={selectedFile.id}
        src={`/api/pdf/${selectedFile.id}`}
        title={`PDF soal: ${displayName(selectedFile.name)}`}
        className="mt-4 h-[78vh] min-h-[32rem] w-full rounded-2xl border border-line bg-white shadow-sheet"
      />
    </section>
  );
}
