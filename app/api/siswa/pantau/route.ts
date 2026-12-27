import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { bacaUjianAktifCached, catatKembali, catatKeluar, tandaiMasuk } from "@/lib/uas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Kejadian = "masuk" | "keluar" | "kembali";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || session.role !== "siswa") {
    return NextResponse.json({ error: "Masuk sebagai siswa dulu." }, { status: 401 });
  }

  let body: { id_ujian?: string; kejadian?: Kejadian };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }

  const kejadian = body.kejadian;
  if (kejadian !== "masuk" && kejadian !== "keluar" && kejadian !== "kembali") {
    return NextResponse.json({ error: "Kejadian tidak dikenal." }, { status: 400 });
  }

  try {
    const aktif = await bacaUjianAktifCached();
    if (!aktif || aktif.id !== body.id_ujian) {
      return NextResponse.json({ ujian: null }, { status: 200 });
    }
    if (kejadian === "masuk") await tandaiMasuk(aktif.id, session.no);
    if (kejadian === "keluar") await catatKeluar(aktif.id, session.no);
    if (kejadian === "kembali") await catatKembali(aktif.id, session.no);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Catatan aktivitas gagal disimpan." }, { status: 503 });
  }
}
