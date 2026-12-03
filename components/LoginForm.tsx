"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function LoginForm({ showHint }: { showHint: boolean }) {
  const router = useRouter();
  const [username, setUsername] = useState("guru");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    const data = (await response.json()) as { error?: string };
    setPending(false);
    if (!response.ok) {
      setError(data.error ?? "Gagal masuk.");
      return;
    }
    router.push("/guru");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto mt-10 max-w-md rounded-3xl border border-line bg-card p-6 sm:p-8">
      <p className="text-xs uppercase tracking-[0.16em] text-moss">Khusus guru</p>
      <h1 className="mt-2 font-serif text-4xl">Masuk untuk mengatur</h1>
      <p className="mt-3 text-sm leading-relaxed text-ink/70">
        Halaman ini hanya untuk guru. Siswa masuk lewat menu Siswa.
      </p>

      {showHint ? (
        <p className="mt-4 rounded-2xl bg-paper px-4 py-3 text-sm text-ink/80">
          Akun awal: <strong>guru</strong> / <strong>guru123</strong>. Ganti kata sandi setelah masuk.
        </p>
      ) : null}

      <label className="mt-6 block text-sm">
        Nama pengguna
        <input
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          autoComplete="username"
          className="mt-1 w-full rounded-2xl border border-line bg-white px-4 py-3 outline-none ring-moss focus:ring-2"
        />
      </label>
      <label className="mt-4 block text-sm">
        Kata sandi
        <input
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="current-password"
          className="mt-1 w-full rounded-2xl border border-line bg-white px-4 py-3 outline-none ring-moss focus:ring-2"
        />
      </label>
      {error ? <p className="mt-4 text-sm text-clay">{error}</p> : null}
      <button
        type="submit"
        disabled={pending}
        className="mt-6 w-full rounded-full bg-moss px-4 py-3 text-paper hover:bg-mossdeep disabled:opacity-60"
      >
        {pending ? "Memeriksa…" : "Masuk"}
      </button>
      <p className="mt-4 text-center text-sm text-ink/70">
        <Link href="/siswa/login" className="text-moss underline">
          Masuk sebagai siswa
        </Link>
      </p>
    </form>
  );
}
