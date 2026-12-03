"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { displayName } from "@/lib/materi";
import type { Settings } from "@/lib/settings";

export function GuruPanel({
  settings,
  username,
  passwordChanged,
}: {
  settings: Settings;
  username: string;
  passwordChanged: boolean;
}) {
  const router = useRouter();
  const [title, setTitle] = useState(settings.title);
  const [schoolName, setSchoolName] = useState(settings.schoolName);
  const [announcement, setAnnouncement] = useState(settings.announcement);
  const [folderUrl, setFolderUrl] = useState(`https://drive.google.com/drive/folders/${settings.driveFolderId}`);
  const [hidden, setHidden] = useState<string[]>(settings.hiddenIds);
  const [files, setFiles] = useState(settings.files);
  const [lastSync, setLastSync] = useState(settings.lastSync);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [hintVisible, setHintVisible] = useState(!passwordChanged);

  const visibleCount = files.filter((file) => !hidden.includes(file.id)).length;
  const syncedLabel = useMemo(() => {
    if (!lastSync) return "Daftar soal mengikuti isi folder Drive.";
    return `Terakhir dibaca ${new Date(lastSync).toLocaleString("id-ID")}.`;
  }, [lastSync]);

  function toggle(id: string) {
    setHidden((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setStatus("");
    const response = await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        schoolName,
        announcement,
        driveFolderUrl: folderUrl,
        hiddenIds: hidden,
      }),
    });
    const data = (await response.json()) as { error?: string };
    setSaving(false);
    if (!response.ok) {
      setError(data.error ?? "Gagal menyimpan.");
      return;
    }
    setStatus("Pengaturan tersimpan.");
    router.refresh();
  }

  async function sync() {
    setSyncing(true);
    setError("");
    setStatus("");
    const response = await fetch("/api/drive/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ driveFolderUrl: folderUrl }),
    });
    const data = (await response.json()) as { error?: string; settings?: Settings };
    setSyncing(false);
    if (!response.ok || !data.settings) {
      setError(data.error ?? "Gagal menyinkronkan.");
      return;
    }
    setFiles(data.settings.files);
    setHidden(data.settings.hiddenIds);
    setLastSync(data.settings.lastSync);
    setFolderUrl(`https://drive.google.com/drive/folders/${data.settings.driveFolderId}`);
    setStatus("Folder Drive berhasil diambil. Setiap PDF tampil utuh.");
    router.refresh();
  }

  async function changePassword(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setStatus("");
    const response = await fetch("/api/auth/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const data = (await response.json()) as { error?: string };
    if (!response.ok) {
      setError(data.error ?? "Gagal mengganti kata sandi.");
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    setHintVisible(false);
    setStatus("Kata sandi diganti. Sesi guru tetap masuk.");
    router.refresh();
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.16em] text-moss">Guru · {username}</p>
          <h1 className="mt-2 font-serif text-4xl sm:text-5xl">Pengaturan bank soal</h1>
        </div>
        <button type="button" onClick={() => void logout()} className="rounded-full border border-line bg-card px-4 py-2 text-sm">
          Keluar
        </button>
      </div>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink/70">
        Siswa hanya melihat PDF utuh. PDF baru di folder Drive ikut masuk ke daftar, tanpa dipecah per materi.
      </p>

      {hintVisible ? (
        <p className="mt-4 rounded-2xl border border-clay/30 bg-white px-4 py-3 text-sm text-clay">
          Kata sandi masih bawaan. Ganti di bagian bawah halaman ini.
        </p>
      ) : null}
      {status ? <p className="mt-4 text-sm text-moss">{status}</p> : null}
      {error ? <p className="mt-4 text-sm text-clay">{error}</p> : null}

      <form onSubmit={save} className="mt-8 space-y-8">
        <section className="rounded-3xl border border-line bg-card p-5 sm:p-6">
          <h2 className="font-serif text-2xl">Tampilan</h2>
          <label className="mt-4 block text-sm">
            Judul
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={80}
              className="mt-1 w-full rounded-2xl border border-line bg-white px-4 py-3 outline-none ring-moss focus:ring-2"
            />
          </label>
          <label className="mt-4 block text-sm">
            Nama sekolah
            <input
              value={schoolName}
              onChange={(event) => setSchoolName(event.target.value)}
              maxLength={80}
              placeholder="Misalnya SMP Negeri 1"
              className="mt-1 w-full rounded-2xl border border-line bg-white px-4 py-3 outline-none ring-moss focus:ring-2"
            />
          </label>
          <label className="mt-4 block text-sm">
            Pengumuman untuk siswa
            <textarea
              value={announcement}
              onChange={(event) => setAnnouncement(event.target.value)}
              maxLength={400}
              rows={3}
              placeholder="Kosongkan kalau tidak ada pengumuman"
              className="mt-1 w-full rounded-2xl border border-line bg-white px-4 py-3 outline-none ring-moss focus:ring-2"
            />
          </label>
        </section>

        <section className="rounded-3xl border border-line bg-card p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-serif text-2xl">PDF untuk siswa</h2>
            <p className="text-sm text-ink/60">
              {visibleCount} dari {files.length} tampil
            </p>
          </div>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => setHidden([])} className="rounded-full bg-paper px-3 py-1.5 text-sm">
              Tampilkan semua
            </button>
            <button
              type="button"
              onClick={() => setHidden(files.map((file) => file.id))}
              className="rounded-full bg-paper px-3 py-1.5 text-sm"
            >
              Sembunyikan semua
            </button>
          </div>
          {files.length === 0 ? (
            <p className="mt-4 text-sm text-ink/60">Belum ada PDF. Sinkronkan folder Drive di bawah.</p>
          ) : (
            <ul className="mt-4 divide-y divide-line">
              {files.map((file) => (
                <li key={file.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="break-words text-sm font-medium">{displayName(file.name)}</p>
                    <p className="text-xs text-ink/50">{file.pageCount ? `${file.pageCount} halaman` : "PDF utuh"}</p>
                  </div>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={!hidden.includes(file.id)}
                      onChange={() => toggle(file.id)}
                      className="h-4 w-4 accent-moss"
                    />
                    Tampil
                  </label>
                </li>
              ))}
            </ul>
          )}
        </section>

        <button
          type="submit"
          disabled={saving}
          className="rounded-full bg-moss px-5 py-3 text-paper hover:bg-mossdeep disabled:opacity-60"
        >
          {saving ? "Menyimpan…" : "Simpan pengaturan"}
        </button>
      </form>

      <section className="mt-8 rounded-3xl border border-line bg-card p-5 sm:p-6">
        <h2 className="font-serif text-2xl">Sumber Google Drive</h2>
        <p className="mt-2 text-sm text-ink/70">
          Taruh PDF baru di folder ini. Halaman siswa membaca folder itu dan menampilkan tiap berkas secara utuh.
        </p>
        <label className="mt-4 block text-sm">
          Tautan folder
          <input
            value={folderUrl}
            onChange={(event) => setFolderUrl(event.target.value)}
            className="mt-1 w-full rounded-2xl border border-line bg-white px-4 py-3 outline-none ring-moss focus:ring-2"
          />
        </label>
        <p className="mt-3 text-sm text-ink/60">{syncedLabel}</p>
        <button
          type="button"
          onClick={() => void sync()}
          disabled={syncing}
          className="mt-4 rounded-full border border-moss px-5 py-3 text-moss hover:bg-moss hover:text-paper disabled:opacity-60"
        >
          {syncing ? "Mengunduh dari Drive…" : "Ambil ulang dari Drive"}
        </button>
      </section>

      <form onSubmit={changePassword} className="mt-8 rounded-3xl border border-line bg-card p-5 sm:p-6">
        <h2 className="font-serif text-2xl">Kata sandi guru</h2>
        <label className="mt-4 block text-sm">
          Kata sandi sekarang
          <input
            type="password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            autoComplete="current-password"
            className="mt-1 w-full rounded-2xl border border-line bg-white px-4 py-3 outline-none ring-moss focus:ring-2"
          />
        </label>
        <label className="mt-4 block text-sm">
          Kata sandi baru
          <input
            type="password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            autoComplete="new-password"
            className="mt-1 w-full rounded-2xl border border-line bg-white px-4 py-3 outline-none ring-moss focus:ring-2"
          />
        </label>
        <button type="submit" className="mt-4 rounded-full bg-ink px-5 py-3 text-paper">
          Ganti kata sandi
        </button>
      </form>
    </div>
  );
}
