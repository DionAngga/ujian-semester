import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { errorMessage } from "@/lib/config";
import { invalidateFolderCache, listFolderPdfs } from "@/lib/drive";
import { displayName, isSafeId } from "@/lib/materi";
import { bacaSiswa } from "@/lib/siswa";
import { akhiriUjian, bacaUjian, mulaiUjian } from "@/lib/uas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || session.role !== "guru") {
    return NextResponse.json({ error: "Masuk sebagai guru dulu." }, { status: 401 });
  }

  let body: { aksi?: string; fileId?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }

  try {
    if (body.aksi === "akhiri") {
      const hasil = await akhiriUjian();
      if (!hasil) {
        return NextResponse.json({ error: "Tidak ada ujian yang sedang berlangsung." }, { status: 409 });
      }
      return NextResponse.json({ ok: true, ujian: hasil });
    }
    if (body.aksi === "mulai") {
      const fileId = String(body.fileId ?? "").trim();
      if (!isSafeId(fileId)) {
        return NextResponse.json({ error: "Berkas ujian tidak valid." }, { status: 400 });
      }
      const file = (await listFolderPdfs(undefined, true)).find((item) => item.id === fileId) ?? null;
      if (!file) {
        return NextResponse.json({ error: "Berkas tidak ada di folder soal Google Drive." }, { status: 404 });
      }
      const sudah = (await bacaUjian()).some((item) => item.id === fileId && item.status === "Berlangsung");
      if (sudah) {
        return NextResponse.json({ error: "Ujian berkas ini sudah berlangsung." }, { status: 409 });
      }
      const students = await bacaSiswa().catch(() => []);
      const hasil = await mulaiUjian(fileId, displayName(file.name), students.map((student) => student.no));
      invalidateFolderCache();
      return NextResponse.json({ ok: true, ujian: hasil });
    }
    return NextResponse.json({ error: "Aksi tidak dikenal." }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ error: errorMessage(error, "Aksi ujian gagal dijalankan.") }, { status: 502 });
  }
}
