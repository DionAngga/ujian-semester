import type { Metadata } from "next";
import { getSession } from "@/lib/auth";
import { bacaRingkasCached } from "@/lib/uas";
import { RuangSiswa } from "@/components/RuangSiswa";

export const metadata: Metadata = { title: "Ruang ujian" };

export const dynamic = "force-dynamic";

export default async function SiswaPage() {
  const session = await getSession();
  if (!session || session.role !== "siswa") return null;

  let awal = { aktif: null as { id: string; judul: string } | null, selesai: null as { id: string; judul: string } | null };
  let errorAwal = "";
  try {
    awal = await bacaRingkasCached();
  } catch {
    errorAwal = "Status ujian belum bisa dibaca. Halaman akan mencoba lagi.";
  }

  return (
    <RuangSiswa nama={session.name} kelas={session.kelas} no={session.no} awal={awal} errorAwal={errorAwal} />
  );
}
