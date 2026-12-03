"use client";

import Link from "next/link";
import { useState } from "react";
import type { Role } from "@/lib/auth";

export function SiteNav({
  title,
  schoolName,
  role,
}: {
  title: string;
  schoolName: string;
  role: Role | null;
}) {
  const [open, setOpen] = useState(false);
  const links = [
    { href: "/", label: "Beranda" },
    { href: role === "siswa" ? "/siswa" : "/siswa/login", label: "Siswa" },
    { href: role === "guru" ? "/guru" : "/guru/login", label: role === "guru" ? "Pengaturan" : "Guru" },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link href="/" className="min-w-0" onClick={() => setOpen(false)}>
          <span className="block truncate font-serif text-lg leading-none text-ink sm:text-xl">{title}</span>
          <span className="mt-1 block truncate text-[0.7rem] uppercase tracking-[0.14em] text-moss sm:text-xs">
            {schoolName || "Soal dari Google Drive"}
          </span>
        </Link>
        <nav className="hidden items-center gap-2 text-sm lg:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`rounded-full px-3 py-2 ${
                link.label === "Guru" || link.label === "Pengaturan"
                  ? "bg-moss text-paper hover:bg-mossdeep"
                  : "text-ink/80 hover:bg-white hover:text-ink"
              }`}
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <button
          type="button"
          className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-line bg-card lg:hidden"
          aria-expanded={open}
          aria-label={open ? "Tutup menu" : "Buka menu"}
          onClick={() => setOpen((value) => !value)}
        >
          <span className="flex w-5 flex-col gap-1.5" aria-hidden>
            <span className="h-0.5 w-full bg-ink" />
            <span className="h-0.5 w-full bg-ink" />
            <span className="h-0.5 w-full bg-ink" />
          </span>
        </button>
      </div>
      {open ? (
        <div className="lg:hidden">
          <button type="button" className="fixed inset-0 z-40 bg-ink/40" aria-label="Tutup menu" onClick={() => setOpen(false)} />
          <nav className="absolute inset-x-0 top-full z-50 border-b border-line bg-paper px-4 py-3 shadow-sheet">
            <ul className="flex flex-col gap-1">
              {links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    onClick={() => setOpen(false)}
                    className="block rounded-2xl px-4 py-3 text-base text-ink hover:bg-white"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
