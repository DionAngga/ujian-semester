"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function StudentShell({
  name,
  className,
  children,
}: {
  name: string;
  className: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const initials = name
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  const links = [
    { href: "/siswa", label: "Dasbor" },
    { href: "/", label: "Bank soal" },
  ];

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      <aside className="hidden border-r border-line bg-card lg:flex lg:flex-col lg:px-4 lg:py-6">
        <p className="px-3 font-serif text-2xl">Area siswa</p>
        <nav className="mt-6 flex flex-col gap-1">
          {links.map((link) => (
            <Link key={link.href} href={link.href} className="rounded-2xl px-3 py-3 text-sm hover:bg-paper">
              {link.label}
            </Link>
          ))}
        </nav>
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-40 border-b border-line bg-paper">
          <div className="flex items-center gap-3 px-4 py-3 sm:px-6">
            <button
              type="button"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-card lg:hidden"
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
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-moss font-medium text-paper">
                {initials}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{name}</span>
                <span className="block truncate text-xs text-ink/60">Kelas {className}</span>
              </span>
            </div>
            <button type="button" onClick={() => void logout()} className="shrink-0 rounded-full border border-line bg-card px-3 py-2 text-sm">
              Keluar
            </button>
          </div>
          {open ? (
            <nav className="border-t border-line px-4 py-2 lg:hidden">
              {links.map((link) => (
                <Link key={link.href} href={link.href} onClick={() => setOpen(false)} className="block rounded-2xl px-3 py-3 text-base hover:bg-white">
                  {link.label}
                </Link>
              ))}
            </nav>
          ) : null}
        </header>
        <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 lg:py-8">{children}</div>
      </div>
    </div>
  );
}
