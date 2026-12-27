import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-lg px-4 py-16">
      <h1 className="font-serif text-4xl">Halaman tidak ada</h1>
      <p className="mt-3 text-ink/70">Alamat yang kamu buka tidak tersedia.</p>
      <Link href="/" className="mt-6 inline-block min-h-11 text-moss underline">
        Kembali ke halaman masuk
      </Link>
    </main>
  );
}
