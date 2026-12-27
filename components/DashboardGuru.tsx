"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PdfViewer } from "@/components/PdfViewer";

type StatusSiswa = "Belum mulai" | "Mengerjakan" | "Keluar layar" | "Selesai";

type DrivePdf = { id: string; name: string };

type StatusTampil = {
  no: string;
  nama: string;
  kelas: string;
  status: StatusSiswa;
  jumlahKeluar: number;
  totalDetik: number;
  updateTerakhir: string | null;
};

type LogBaris = { waktu: string; idUjian: string; no: string; kejadian: string };

type MonitorData = {
  files: DrivePdf[];
  aktif: { id: string; judul: string } | null;
  terakhir: { id: string; judul: string } | null;
  siswa: StatusTampil[];
  log: LogBaris[];
  filesError: string;
};

type Toast = { id: number; judul: string; detail: string };

const POLL_MS = 3000;

function formatNama(fileName: string) {
  return fileName.replace(/\.pdf$/i, "").replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
}

function formatDetik(total: number) {
  const detik = Math.max(0, Math.floor(total));
  if (detik < 60) return `${detik} dtk`;
  const menit = Math.floor(detik / 60);
  const sisa = detik % 60;
  if (menit < 60) return `${menit} mnt ${sisa} dtk`;
  const jam = Math.floor(menit / 60);
  return `${jam} jam ${menit % 60} mnt`;
}

function formatJam(iso: string | null) {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

const STATUS_STYLE: Record<StatusSiswa, string> = {
  "Belum mulai": "bg-paper text-ink/70 border-line",
  Mengerjakan: "bg-moss text-paper border-moss",
  "Keluar layar": "bg-clay text-paper border-clay",
  Selesai: "bg-ink text-paper border-ink",
};

export function DashboardGuru({ awal, errorAwal }: { awal: MonitorData | null; errorAwal: string }) {
  const router = useRouter();
  const [data, setData] = useState<MonitorData | null>(awal);
  const [error, setError] = useState(errorAwal);
  const [aksiError, setAksiError] = useState("");
  const [busy, setBusy] = useState("");
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [sekarang, setSekarang] = useState(() => Date.now());
  const [preview, setPreview] = useState<{ id: string; judul: string } | null>(null);
  const [konfirmasi, setKonfirmasi] = useState<{ tipe: "mulai"; file: DrivePdf } | { tipe: "akhiri" } | null>(null);

  const prevKeluarRef = useRef<Map<string, number> | null>(null);
  const toastIdRef = useRef(1);
  const dataRef = useRef<MonitorData | null>(awal);
  dataRef.current = data;

  const tarik = useCallback(async (awalData = false) => {
    try {
      const response = await fetch("/api/guru/monitor", { cache: "no-store" });
      if (response.status === 401) {
        router.replace("/");
        return;
      }
      const json = (await response.json().catch(() => ({}))) as Partial<MonitorData> & { error?: string };
      if (!response.ok || !json.siswa) {
        throw new Error(json.error ?? "Data pemantauan gagal dibaca.");
      }
      const next = json as MonitorData;
      setData(next);
      setError("");

      const prev = prevKeluarRef.current;
      const map = new Map(next.siswa.map((item) => [item.no, item.jumlahKeluar]));
      if (!awalData && prev && next.aktif) {
        const baru: Toast[] = [];
        for (const siswa of next.siswa) {
          const sebelum = prev.get(siswa.no) ?? 0;
          if (siswa.jumlahKeluar > sebelum) {
            baru.push({
              id: toastIdRef.current++,
              judul: `${siswa.nama} keluar layar`,
              detail: `Kelas ${siswa.kelas || "—"} · No. ${siswa.no} · keluar ke-${siswa.jumlahKeluar}`,
            });
          }
        }
        if (baru.length) {
          setToasts((current) => [...baru, ...current].slice(0, 5));
        }
      }
      prevKeluarRef.current = map;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Data pemantauan gagal dibaca.");
    }
  }, [router]);

  useEffect(() => {
    if (awal) {
      prevKeluarRef.current = new Map(awal.siswa.map((item) => [item.no, item.jumlahKeluar]));
    }
    let stop = false;
    let timer: number | null = null;
    async function loop() {
      await tarik();
      if (!stop) timer = window.setTimeout(loop, POLL_MS);
    }
    timer = window.setTimeout(loop, POLL_MS);
    return () => {
      stop = true;
      if (timer) window.clearTimeout(timer);
    };
  }, [tarik, awal]);

  const aktif = data?.aktif ?? null;

  // Judul tab ikut menandai ujian yang sedang berlangsung.
  useEffect(() => {
    document.title = aktif ? "● Ujian berlangsung · Dashboard guru" : "Dashboard guru · Ujian Matematika";
  }, [aktif]);

  // Jam berjalan untuk siswa yang sedang keluar layar.
  const adaKeluar = data?.siswa.some((item) => item.status === "Keluar layar") ?? false;
  useEffect(() => {
    if (!adaKeluar) return;
    setSekarang(Date.now());
    const timer = window.setInterval(() => setSekarang(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [adaKeluar]);

  useEffect(() => {
    if (!toasts.length) return;
    const timer = window.setTimeout(() => {
      setToasts((current) => current.slice(0, -1));
    }, 9000);
    return () => window.clearTimeout(timer);
  }, [toasts]);

  // Tutup pratinjau soal dengan tombol Esc.
  useEffect(() => {
    if (!preview) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setPreview(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [preview]);

  // Tutup popup konfirmasi dengan tombol Esc (kecuali sedang memproses).
  useEffect(() => {
    if (!konfirmasi || busy) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setKonfirmasi(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [konfirmasi, busy]);

  const hitung = useMemo(() => {
    const siswa = data?.siswa ?? [];
    return {
      belum: siswa.filter((item) => item.status === "Belum mulai").length,
      mengerjakan: siswa.filter((item) => item.status === "Mengerjakan").length,
      keluar: siswa.filter((item) => item.status === "Keluar layar").length,
      selesai: siswa.filter((item) => item.status === "Selesai").length,
      totalKeluar: siswa.reduce((sum, item) => sum + item.jumlahKeluar, 0),
      totalDetik: siswa.reduce((sum, item) => sum + item.totalDetik, 0),
    };
  }, [data]);

  function detikBerjalan(siswa: StatusTampil) {
    if (siswa.status !== "Keluar layar" || !siswa.updateTerakhir) return siswa.totalDetik;
    const mulai = Date.parse(siswa.updateTerakhir);
    if (!Number.isFinite(mulai)) return siswa.totalDetik;
    return siswa.totalDetik + Math.max(0, Math.floor((sekarang - mulai) / 1000));
  }

  async function aksi(body: { aksi: "mulai"; fileId: string } | { aksi: "akhiri" }) {
    setBusy(body.aksi === "mulai" ? body.fileId : "akhiri");
    setAksiError("");
    try {
      const response = await fetch("/api/guru/ujian", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setAksiError(json.error ?? "Aksi gagal dijalankan.");
        return;
      }
      await tarik();
    } catch {
      setAksiError("Tidak bisa terhubung ke server. Coba lagi.");
    } finally {
      setBusy("");
    }
  }

  function mulai(file: DrivePdf) {
    setAksiError("");
    setKonfirmasi({ tipe: "mulai", file });
  }

  function akhiri() {
    setAksiError("");
    setKonfirmasi({ tipe: "akhiri" });
  }

  async function konfirmasiJalankan() {
    const target = konfirmasi;
    if (!target) return;
    if (target.tipe === "mulai") {
      prevKeluarRef.current = null;
      await aksi({ aksi: "mulai", fileId: target.file.id });
    } else {
      await aksi({ aksi: "akhiri" });
    }
    setKonfirmasi(null);
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    router.replace("/");
    router.refresh();
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-line bg-paper">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <p className="truncate font-serif text-lg leading-none sm:text-xl">Dashboard guru</p>
            <p className="mt-1 truncate text-[0.7rem] uppercase tracking-[0.14em] text-moss sm:text-xs">
              Ujian Matematika SMP
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/guru/pengaturan"
              className="flex min-h-11 items-center rounded-full border border-line bg-card px-4 py-2 text-sm"
            >
              Pengaturan
            </Link>
            <button
              type="button"
              onClick={() => void logout()}
              className="min-h-11 shrink-0 rounded-full border border-line bg-card px-4 py-2 text-sm"
            >
              Keluar
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 pb-24 pt-5 sm:px-6 sm:pt-7">
        {aktif ? (
          <section className="rounded-3xl border-4 border-clay/60 bg-moss p-5 text-paper shadow-sheet sm:p-6" aria-live="polite">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.16em]">
                  <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-paper" aria-hidden />
                  Ujian sedang berlangsung
                </p>
                <button
                  type="button"
                  onClick={() => setPreview({ id: aktif.id, judul: aktif.judul })}
                  title="Lihat detail soal"
                  className="mt-2 block max-w-full break-words text-left font-serif text-2xl leading-tight underline-offset-4 hover:underline sm:text-3xl"
                >
                  {aktif.judul}
                </button>
                <p className="mt-1 text-sm text-paper/80">Soal terbuka untuk siswa yang masuk. Pantauan diperbarui otomatis.</p>
              </div>
              <button
                type="button"
                onClick={() => void akhiri()}
                disabled={busy === "akhiri"}
                className="min-h-12 shrink-0 rounded-full bg-clay px-6 py-3 font-medium text-paper hover:opacity-95 disabled:opacity-60"
              >
                {busy === "akhiri" ? "Mengakhiri…" : "Akhiri ujian"}
              </button>
            </div>
          </section>
        ) : (
          <section className="rounded-3xl border border-line bg-card p-5 sm:p-6">
            <p className="text-xs uppercase tracking-[0.16em] text-moss">Mulai ujian</p>
            <h1 className="mt-2 font-serif text-2xl sm:text-3xl">Belum ada ujian yang berlangsung</h1>
            <p className="mt-2 text-sm leading-relaxed text-ink/70">
              Pilih salah satu PDF soal dari folder Google Drive. Siswa yang sedang menunggu akan langsung melihat soal.
            </p>
            {(data?.filesError || error) ? (
              <p className="mt-4 rounded-2xl border border-clay/30 bg-white px-4 py-3 text-sm text-clay">
                {data?.filesError || error}
              </p>
            ) : null}
            {data && data.files.length === 0 ? (
              <p className="mt-4 text-sm text-ink/60">Belum ada PDF di folder soal Google Drive.</p>
            ) : null}
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {(data?.files ?? []).map((file) => (
                <li key={file.id} className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4">
                  <div className="min-w-0">
                    <p className="text-xs uppercase tracking-[0.14em] text-moss">PDF soal</p>
                    <button
                      type="button"
                      onClick={() => setPreview({ id: file.id, judul: formatNama(file.name) })}
                      title="Lihat detail soal"
                      className="mt-1 block w-full break-words text-left font-medium underline-offset-4 hover:underline"
                    >
                      {formatNama(file.name)}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => void mulai(file)}
                    disabled={Boolean(busy)}
                    className="min-h-12 rounded-full bg-moss px-5 py-3 text-paper hover:bg-mossdeep disabled:opacity-60"
                  >
                    {busy === file.id ? "Memulai…" : "Mulai ujian"}
                  </button>
                </li>
              ))}
            </ul>
            {data?.terakhir ? (
              <p className="mt-5 text-sm text-ink/60">
                Ujian terakhir yang diakhiri: <span className="font-medium text-ink/80">{data.terakhir.judul}</span>
              </p>
            ) : null}
          </section>
        )}

        {aksiError ? (
          <p className="mt-4 rounded-2xl border border-clay/30 bg-white px-4 py-3 text-sm text-clay" role="alert">
            {aksiError}
          </p>
        ) : null}
        {error && data ? (
          <p className="mt-4 rounded-2xl border border-clay/30 bg-white px-4 py-3 text-sm text-clay">{error}</p>
        ) : null}
        {!data && error ? (
          <p className="mt-4 rounded-2xl border border-clay/30 bg-white px-4 py-3 text-sm text-clay">{error}</p>
        ) : null}

        <section className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Ringkasan label="Belum mulai" nilai={hitung.belum} />
          <Ringkasan label="Mengerjakan" nilai={hitung.mengerjakan} aksen="moss" />
          <Ringkasan label="Keluar layar" nilai={hitung.keluar} aksen={hitung.keluar > 0 ? "clay" : undefined} />
          <Ringkasan label="Selesai" nilai={hitung.selesai} aksen="ink" />
        </section>

        <section className="mt-3 grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-line bg-card px-4 py-3">
            <p className="text-xs text-ink/60">Total keluar layar</p>
            <p className="mt-1 font-serif text-2xl">{hitung.totalKeluar} kali</p>
          </div>
          <div className="rounded-2xl border border-line bg-card px-4 py-3">
            <p className="text-xs text-ink/60">Total waktu keluar</p>
            <p className="mt-1 font-serif text-2xl">{formatDetik(hitung.totalDetik)}</p>
          </div>
        </section>

        <section className="mt-6 rounded-3xl border border-line bg-card p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif text-2xl">Status siswa</h2>
            <p className="text-xs text-ink/50">Diperbarui otomatis tiap {POLL_MS / 1000} detik</p>
          </div>

          {(data?.siswa.length ?? 0) === 0 ? (
            <p className="mt-4 text-sm text-ink/60">
              {data ? "Belum ada data siswa di Spreadsheet." : "Menunggu data dari server…"}
            </p>
          ) : (
            <>
              {/* Tampilan kartu untuk HP */}
              <ul className="mt-4 grid gap-3 md:hidden">
                {data!.siswa.map((siswa) => (
                  <li
                    key={siswa.no}
                    className={`rounded-2xl border p-4 ${
                      siswa.status === "Keluar layar" ? "border-clay/50 bg-white" : "border-line bg-white"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="break-words font-medium">{siswa.nama}</p>
                        <p className="text-xs text-ink/60">
                          No. {siswa.no} · Kelas {siswa.kelas || "—"}
                        </p>
                      </div>
                      <span className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-medium ${STATUS_STYLE[siswa.status]}`}>
                        {siswa.status}
                      </span>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
                      <p className="text-ink/70">
                        Keluar: <span className="font-medium text-ink">{siswa.jumlahKeluar}×</span>
                      </p>
                      <p className="text-ink/70">
                        Durasi: <span className="font-medium text-ink">{formatDetik(detikBerjalan(siswa))}</span>
                      </p>
                    </div>
                  </li>
                ))}
              </ul>

              {/* Tampilan tabel untuk layar lebar */}
              <div className="mt-4 hidden overflow-x-auto md:block">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs uppercase tracking-[0.1em] text-ink/50">
                    <tr className="border-b border-line">
                      <th className="py-2 pr-3 font-medium">No</th>
                      <th className="py-2 pr-3 font-medium">Nama</th>
                      <th className="py-2 pr-3 font-medium">Kelas</th>
                      <th className="py-2 pr-3 font-medium">Status</th>
                      <th className="py-2 pr-3 text-right font-medium">Keluar</th>
                      <th className="py-2 pr-3 text-right font-medium">Total detik</th>
                      <th className="py-2 font-medium">Terakhir</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data!.siswa.map((siswa) => (
                      <tr
                        key={siswa.no}
                        className={`border-b border-line/70 last:border-0 ${
                          siswa.status === "Keluar layar" ? "bg-clay/5" : ""
                        }`}
                      >
                        <td className="py-3 pr-3 tabular-nums">{siswa.no}</td>
                        <td className="py-3 pr-3 font-medium">{siswa.nama}</td>
                        <td className="py-3 pr-3 text-ink/70">{siswa.kelas || "—"}</td>
                        <td className="py-3 pr-3">
                          <span className={`inline-block rounded-full border px-2.5 py-1 text-xs font-medium ${STATUS_STYLE[siswa.status]}`}>
                            {siswa.status}
                          </span>
                        </td>
                        <td className="py-3 pr-3 text-right tabular-nums">{siswa.jumlahKeluar}×</td>
                        <td className="py-3 pr-3 text-right tabular-nums">{formatDetik(detikBerjalan(siswa))}</td>
                        <td className="py-3 text-ink/60">{formatJam(siswa.updateTerakhir)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>

        {(data?.log.length ?? 0) > 0 ? (
          <section className="mt-6 rounded-3xl border border-line bg-card p-4 sm:p-6">
            <h2 className="font-serif text-2xl">Aktivitas terbaru</h2>
            <ul className="mt-3 divide-y divide-line text-sm">
              {data!.log.map((item, index) => (
                <li key={`${item.waktu}-${item.no}-${index}`} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-2">
                  <span className="tabular-nums text-xs text-ink/50">{formatJam(item.waktu)}</span>
                  {item.no ? <span className="font-medium">No. {item.no}</span> : null}
                  <span className={item.kejadian.startsWith("Keluar") ? "text-clay" : "text-ink/75"}>{item.kejadian}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </main>

      {konfirmasi ? (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/50 p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label={konfirmasi.tipe === "mulai" ? "Konfirmasi mulai ujian" : "Konfirmasi akhiri ujian"}
        >
          <div className="w-full max-w-md rounded-3xl border border-line bg-paper p-5 shadow-sheet sm:p-6">
            <h2 className="font-serif text-xl">
              {konfirmasi.tipe === "mulai" ? "Mulai ujian?" : "Akhiri ujian?"}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink/70">
              {konfirmasi.tipe === "mulai"
                ? `Soal "${formatNama(konfirmasi.file.name)}" akan langsung terbuka untuk siswa yang sedang menunggu.`
                : "Semua siswa tidak akan bisa membuka soal lagi dan pantauan dihentikan."}
            </p>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setKonfirmasi(null)}
                disabled={Boolean(busy)}
                className="min-h-12 rounded-full border border-line bg-card px-5 py-3 text-sm disabled:opacity-60"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void konfirmasiJalankan()}
                disabled={Boolean(busy)}
                className={`min-h-12 rounded-full px-6 py-3 font-medium text-paper disabled:opacity-60 ${
                  konfirmasi.tipe === "mulai" ? "bg-moss hover:bg-mossdeep" : "bg-clay hover:opacity-95"
                }`}
              >
                {busy
                  ? konfirmasi.tipe === "mulai"
                    ? "Memulai…"
                    : "Mengakhiri…"
                  : konfirmasi.tipe === "mulai"
                    ? "Mulai ujian"
                    : "Akhiri ujian"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {preview ? (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-ink/50 p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={`Pratinjau soal ${preview.judul}`}
        >
          <div className="mx-auto w-full max-w-4xl rounded-3xl border border-line bg-paper shadow-sheet">
            <div className="sticky top-0 z-10 flex items-center justify-between gap-3 rounded-t-3xl border-b border-line bg-paper px-4 py-3 sm:px-6">
              <div className="min-w-0">
                <p className="text-xs uppercase tracking-[0.14em] text-moss">Detail soal</p>
                <p className="truncate font-medium">{preview.judul}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreview(null)}
                className="min-h-11 shrink-0 rounded-full border border-line bg-card px-4 py-2 text-sm"
              >
                Tutup
              </button>
            </div>
            <div className="px-4 pb-6 pt-3 sm:px-6">
              <PdfViewer fileId={preview.id} />
            </div>
          </div>
        </div>
      ) : null}

      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex flex-col items-center gap-2 px-4 pb-4" aria-live="assertive">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-2xl border border-clay/40 bg-white px-4 py-3 shadow-sheet"
          >
            <span className="mt-1 h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-clay" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="font-medium text-clay">{toast.judul}</p>
              <p className="text-xs text-ink/70">{toast.detail}</p>
            </div>
            <button
              type="button"
              onClick={() => setToasts((current) => current.filter((item) => item.id !== toast.id))}
              className="shrink-0 rounded-full px-2 py-1 text-xs text-ink/50 hover:bg-paper"
              aria-label="Tutup notifikasi"
            >
              Tutup
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function Ringkasan({ label, nilai, aksen }: { label: string; nilai: number; aksen?: "moss" | "clay" | "ink" }) {
  const gaya =
    aksen === "moss"
      ? "border-moss/40 bg-moss text-paper"
      : aksen === "clay"
        ? "border-clay/40 bg-clay text-paper"
        : aksen === "ink"
          ? "border-ink/20 bg-ink text-paper"
          : "border-line bg-card text-ink";
  return (
    <div className={`rounded-2xl border px-4 py-3 ${gaya}`}>
      <p className="text-xs opacity-70">{label}</p>
      <p className="mt-1 font-serif text-3xl">{nilai}</p>
    </div>
  );
}
