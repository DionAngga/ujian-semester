import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg py-10">
      <h1 className="font-serif text-4xl">Halaman tidak ada</h1>
      <p className="mt-3 text-ink/70">Berkas itu tidak ada di bank soal.</p>
      <Link href="/" className="mt-6 inline-block text-moss underline">
        Kembali ke daftar soal
      </Link>
    </div>
  );
}
