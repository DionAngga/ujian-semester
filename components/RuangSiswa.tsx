"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { PdfViewer } from "@/components/PdfViewer";

type UjianRingkas = { id: string; judul: string };

type Ringkas = {
  aktif: UjianRingkas | null;
  selesai: UjianRingkas | null;
};

type Kejadian = "masuk" | "keluar" | "kembali";

const POLL_MS = 4000;
const HIDDEN_GRACE_MS = 400;

export function RuangSiswa({
  nama,
  kelas,
  no,
  awal,
  errorAwal,
}: {
  nama: string;
  kelas: string;
  no: string;
  awal: Ringkas;
  errorAwal: string;
}) {
  const router = useRouter();
  const [ringkas, setRingkas] = useState<Ringkas>(awal);
  const [status, setStatus] = useState<"menunggu" | "berlangsung" | "selesai">(
    awal.aktif ? "berlangsung" : awal.selesai ? "selesai" : "menunggu",
  );
  const [error, setError] = useState(errorAwal);
  const [keluarLayar, setKeluarLayar] = useState(false);
  const [keluarTercatat, setKeluarTercatat] = useState<Record<string, number>>({});

  const statusRef = useRef(status);
  statusRef.current = status;
  const aktifIdRef = useRef<string | null>(awal.aktif?.id ?? null);
  aktifIdRef.current = status === "berlangsung" ? ringkas.aktif?.id ?? null : null;
  const keluarRef = useRef(false);
  const hadirIdRef = useRef<string | null>(null);
  const hiddenTimerRef = useRef<number | null>(null);
  const blurTimerRef = useRef<number | null>(null);
  const antrianRef = useRef<Promise<void>>(Promise.resolve());

  const kirim = useCallback((kejadian: Kejadian, idUjian: string) => {
    antrianRef.current = antrianRef.current
      .then(async () => {
        const response = await fetch("/api/siswa/pantau", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id_ujian: idUjian, kejadian }),
          keepalive: true,
        });
        if (response.ok && kejadian === "keluar") {
          setKeluarTercatat((current) => ({ ...current, [idUjian]: (current[idUjian] ?? 0) + 1 }));
        }
      })
      .catch(() => undefined);
    return antrianRef.current;
  }, []);

  // Polling status ujian dari server.
  useEffect(() => {
    let stop = false;
    let timer: number | null = null;

    async function cek() {
      try {
        const response = await fetch("/api/siswa/ruang", { cache: "no-store" });
        if (response.status === 401) {
          router.replace("/");
          return;
        }
        if (!response.ok) throw new Error("gagal");
        const data = (await response.json()) as Ringkas;
        if (stop) return;
        setError("");
        setRingkas(data);
        setStatus(data.aktif ? "berlangsung" : data.selesai ? "selesai" : "menunggu");
      } catch {
        if (!stop) setError("Koneksi ke server terputus. Mencoba lagi…");
      }
      if (!stop) timer = window.setTimeout(cek, POLL_MS);
    }

    timer = window.setTimeout(cek, POLL_MS);
    return () => {
      stop = true;
      if (timer) window.clearTimeout(timer);
    };
  }, [router]);

  // Saat status berubah (mulai selesai atau ganti ujian), bersihkan penanda keluar.
  useEffect(() => {
    if (status !== "berlangsung") {
      keluarRef.current = false;
      setKeluarLayar(false);
    }
  }, [status]);

  // Saat ujian berlangsung: kirim "masuk" sekali, lalu pantau keluar layar.
  const idAktif = status === "berlangsung" ? ringkas.aktif?.id ?? null : null;
  useEffect(() => {
    if (!idAktif) {
      hadirIdRef.current = null;
      return;
    }
    const idUjian = idAktif;

    if (hadirIdRef.current !== idUjian) {
      hadirIdRef.current = idUjian;
      kirim("masuk", idUjian);
      if (document.visibilityState === "hidden") catatKeluar();
    }

    function catatKeluar() {
      if (keluarRef.current) return;
      if (statusRef.current !== "berlangsung") return;
      const id = aktifIdRef.current;
      if (!id) return;
      keluarRef.current = true;
      setKeluarLayar(true);
      kirim("keluar", id);
    }

    function kembaliKeLayar() {
      if (!keluarRef.current) return;
      keluarRef.current = false;
      setKeluarLayar(false);
      const id = aktifIdRef.current;
      if (id && statusRef.current === "berlangsung") kirim("kembali", id);
    }

    function batalkanJeda() {
      if (hiddenTimerRef.current) {
        window.clearTimeout(hiddenTimerRef.current);
        hiddenTimerRef.current = null;
      }
      if (blurTimerRef.current) {
        window.clearTimeout(blurTimerRef.current);
        blurTimerRef.current = null;
      }
    }

    function onVisibility() {
      if (document.visibilityState === "hidden") {
        batalkanJeda();
        // Jeda singkat agar klik di dalam PDF tidak langsung dihitung keluar.
        hiddenTimerRef.current = window.setTimeout(() => {
          if (document.visibilityState === "hidden") catatKeluar();
        }, HIDDEN_GRACE_MS);
      } else {
        batalkanJeda();
        if (keluarRef.current) kembaliKeLayar();
      }
    }

    function onBlur() {
      // Pindah aplikasi di desktop tidak selalu mengubah visibilityState,
      // jadi blur dihitung keluar setelah jeda singkat.
      if (document.visibilityState !== "visible") return;
      if (blurTimerRef.current) window.clearTimeout(blurTimerRef.current);
      blurTimerRef.current = window.setTimeout(() => {
        if (document.visibilityState === "visible" && !document.hasFocus()) catatKeluar();
      }, HIDDEN_GRACE_MS);
    }

    function onFocus() {
      batalkanJeda();
      if (document.visibilityState === "visible") kembaliKeLayar();
    }

    function onPageHide() {
      catatKeluar();
    }

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("pagehide", onPageHide);
      batalkanJeda();
    };
  }, [idAktif, kirim]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    router.replace("/");
    router.refresh();
  }

  const initials = nama
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-line bg-paper">
        <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-4 py-3 sm:px-6">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-moss text-sm font-medium text-paper">
            {initials}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{nama}</span>
            <span className="block truncate text-xs text-ink/60">
              No. {no} · Kelas {kelas || "—"}
            </span>
          </span>
          <button
            type="button"
            onClick={() => void logout()}
            className="shrink-0 min-h-11 rounded-full border border-line bg-card px-4 py-2 text-sm"
          >
            Keluar
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {status === "menunggu" ? (
          <section className="mx-auto max-w-xl rounded-3xl border border-line bg-card p-6 text-center sm:p-10">
            <p className="text-xs uppercase tracking-[0.18em] text-moss">Ruang ujian</p>
            <h1 className="mt-3 font-serif text-3xl leading-tight sm:text-4xl">Menunggu guru memulai ujian</h1>
            <p className="mt-3 text-sm leading-relaxed text-ink/70">
              Tetap di halaman ini. Halaman akan otomatis terbuka saat guru memulai ujian.
            </p>
            <div className="mt-6 flex items-center justify-center gap-3 text-sm text-ink/60" aria-live="polite">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-moss" aria-hidden />
              Memeriksa status setiap beberapa detik…
            </div>
            <AturanKeluar />
            {error ? <p className="mt-5 text-sm text-clay">{error}</p> : null}
          </section>
        ) : null}

        {status === "berlangsung" && ringkas.aktif ? (
          <div>
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs uppercase tracking-[0.16em] text-moss">Ujian berlangsung</p>
                <h1 className="mt-1 break-words font-serif text-2xl leading-tight sm:text-3xl">{ringkas.aktif.judul}</h1>
              </div>
              <span className="inline-flex items-center gap-2 rounded-full bg-moss px-3 py-1.5 text-xs font-medium text-paper">
                <span className="h-2 w-2 animate-pulse rounded-full bg-paper" aria-hidden />
                Sedang berlangsung
              </span>
            </div>

            <AturanKeluar keluarTercatat={keluarTercatat[ringkas.aktif.id] ?? 0} />

            {error ? (
              <p className="mb-4 rounded-2xl border border-clay/30 bg-white px-4 py-3 text-sm text-clay" role="status">
                {error}
              </p>
            ) : null}

            <PdfViewer fileId={ringkas.aktif.id} />
          </div>
        ) : null}

        {status === "selesai" ? (
          <section className="mx-auto max-w-xl rounded-3xl border border-line bg-card p-6 text-center sm:p-10">
            <p className="text-xs uppercase tracking-[0.18em] text-moss">Ujian selesai</p>
            <h1 className="mt-3 font-serif text-3xl leading-tight sm:text-4xl">Ujian sudah diakhiri</h1>
            <p className="mt-3 text-sm leading-relaxed text-ink/70">
              Soal sudah ditutup. Terima kasih sudah mengikuti ujian.
            </p>
            <p className="mt-4 text-sm text-ink/60">Kamu bisa menutup halaman ini atau keluar dari akun.</p>
            <button
              type="button"
              onClick={() => void logout()}
              className="mt-6 min-h-11 rounded-full bg-moss px-5 py-2.5 text-paper hover:bg-mossdeep"
            >
              Keluar
            </button>
          </section>
        ) : null}
      </main>

      {keluarLayar && status === "berlangsung" ? (
        <div
          className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-md rounded-2xl border border-clay/40 bg-white px-4 py-3 text-sm text-clay shadow-sheet"
          role="status"
        >
          Kamu terdeteksi keluar dari layar ujian. Aktivitas ini dicatat dan dilaporkan ke guru.
        </div>
      ) : null}
    </div>
  );
}

function AturanKeluar({ keluarTercatat }: { keluarTercatat?: number }) {
  return (
    <div className="mt-5 rounded-2xl border border-line bg-paper px-4 py-3 text-left text-sm text-ink/80">
      <p className="font-medium text-ink">Aturan selama ujian</p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink/75">
        <li>Tetap di halaman soal sampai guru mengakhiri ujian.</li>
        <li>
          Pindah tab, membuka aplikasi lain, atau keluar dari layar ujian <strong>dicatat</strong> dan dilaporkan ke guru.
        </li>
        <li>Klik, geser, atau perbesar PDF di dalam halaman ini tidak dihitung keluar.</li>
      </ul>
      {typeof keluarTercatat === "number" && keluarTercatat > 0 ? (
        <p className="mt-2 rounded-xl bg-white px-3 py-2 text-xs text-clay">
          Kamu sudah tercatat keluar layar {keluarTercatat} kali.
        </p>
      ) : null}
    </div>
  );
}
