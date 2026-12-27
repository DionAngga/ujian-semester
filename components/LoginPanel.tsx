"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Peran = "siswa" | "guru";

export function LoginPanel({ awal = "siswa" }: { awal?: Peran }) {
  const router = useRouter();
  const [peran, setPeran] = useState<Peran>(awal);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  function pilihPeran(next: Peran) {
    if (next === peran) return;
    setPeran(next);
    setUsername("");
    setPassword("");
    setError("");
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      const response = await fetch(peran === "siswa" ? "/api/siswa/login" : "/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Gagal masuk.");
        setPending(false);
        return;
      }
      router.push(peran === "siswa" ? "/siswa" : "/guru");
      router.refresh();
    } catch {
      setError("Tidak bisa terhubung ke server. Coba lagi.");
      setPending(false);
    }
  }

  const isSiswa = peran === "siswa";

  return (
    <div className="mx-auto w-full max-w-md">
      <div className="text-center">
        <p className="text-xs uppercase tracking-[0.18em] text-moss">Ujian Matematika SMP</p>
        <h1 className="mt-3 font-serif text-4xl leading-tight sm:text-5xl">{isSiswa ? "Masuk ujian" : "Masuk guru"}</h1>
        <p className="mt-3 text-sm leading-relaxed text-ink/70">
          {isSiswa
            ? "Masuk dengan nomor atau nama dan kata sandi dari guru. Setelah masuk, kamu langsung berada di ruang ujian."
            : "Masuk untuk memulai, mengakhiri, dan memantau ujian siswa."}
        </p>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-1 rounded-full border border-line bg-card p-1" role="tablist" aria-label="Pilih jenis akun">
        <button
          type="button"
          role="tab"
          aria-selected={isSiswa}
          onClick={() => pilihPeran("siswa")}
          className={`min-h-11 rounded-full px-4 text-sm font-medium transition ${
            isSiswa ? "bg-moss text-paper" : "text-ink/70 hover:bg-paper"
          }`}
        >
          Siswa
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={!isSiswa}
          onClick={() => pilihPeran("guru")}
          className={`min-h-11 rounded-full px-4 text-sm font-medium transition ${
            !isSiswa ? "bg-moss text-paper" : "text-ink/70 hover:bg-paper"
          }`}
        >
          Guru
        </button>
      </div>

      <form onSubmit={onSubmit} className="mt-4 rounded-3xl border border-line bg-card p-5 sm:p-7">
        <label className="block text-sm">
          {isSiswa ? "Nomor atau nama" : "Nama pengguna"}
          <input
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            required
            placeholder={isSiswa ? "Contoh: 12 atau Nama Lengkap" : ""}
            className="mt-1 min-h-12 w-full rounded-2xl border border-line bg-white px-4 py-3 outline-none ring-moss placeholder:text-ink/35 focus:ring-2"
          />
        </label>
        <label className="mt-4 block text-sm">
          Kata sandi
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            required
            className="mt-1 min-h-12 w-full rounded-2xl border border-line bg-white px-4 py-3 outline-none ring-moss focus:ring-2"
          />
        </label>
        {error ? (
          <p className="mt-4 rounded-2xl border border-clay/30 bg-white px-4 py-3 text-sm text-clay" role="alert">
            {error}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={pending}
          className="mt-5 min-h-12 w-full rounded-full bg-moss px-4 py-3 text-paper transition hover:bg-mossdeep disabled:opacity-60"
        >
          {pending ? "Memeriksa…" : "Masuk"}
        </button>
      </form>
    </div>
  );
}
