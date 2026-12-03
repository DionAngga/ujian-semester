"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { PublicStudent } from "@/lib/siswa-roster";

export function SiswaLoginForm({ students }: { students: PublicStudent[] }) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    const response = await fetch("/api/siswa/login", {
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
    router.push("/siswa");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto mt-6 w-full max-w-md rounded-3xl border border-line bg-card p-5 sm:mt-10 sm:p-8">
      <p className="text-sm">
        <Link href="/" className="text-moss">
          ← Beranda
        </Link>
      </p>
      <p className="mt-4 text-xs uppercase tracking-[0.16em] text-moss">Khusus siswa</p>
      <h1 className="mt-2 font-serif text-3xl sm:text-4xl">Masuk ke ruang siswa</h1>
      <p className="mt-3 text-sm leading-relaxed text-ink/70">
        Nomor, nama, kelas, dan kata sandi mengikuti daftar siswa. Isi nomor atau nama, lalu kata sandi.
      </p>
      {students.length ? (
        <ul className="mt-4 max-h-52 space-y-2 overflow-y-auto">
          {students.map((student) => (
            <li key={student.no}>
              <button
                type="button"
                onClick={() => setUsername(student.no)}
                className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-2xl border px-4 py-2 text-left text-sm ${
                  username === student.no ? "border-moss bg-paper" : "border-line bg-white"
                }`}
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium">{student.nama}</span>
                  <span className="block truncate text-xs text-ink/60">Kelas {student.kelas || "—"}</span>
                </span>
                <span className="shrink-0 text-moss">No. {student.no}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 rounded-2xl bg-paper px-4 py-3 text-sm text-ink/70">Daftar siswa belum terbaca.</p>
      )}
      <label className="mt-6 block text-sm">
        Nomor atau nama
        <input
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          autoComplete="username"
          placeholder="1"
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
        className="mt-6 min-h-11 w-full rounded-full bg-moss px-4 py-3 text-paper hover:bg-mossdeep disabled:opacity-60"
      >
        {pending ? "Memeriksa…" : "Masuk"}
      </button>
      <p className="mt-4 text-center text-sm text-ink/70">
        <Link href="/guru/login" className="text-moss underline">
          Masuk sebagai guru
        </Link>
      </p>
    </form>
  );
}
