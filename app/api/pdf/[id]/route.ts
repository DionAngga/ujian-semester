import { getSession } from "@/lib/auth";
import { downloadDriveRange, fileInFolder, getDrivePdfMeta, parseRange } from "@/lib/drive";
import { isSafeId } from "@/lib/materi";
import { bacaRingkasCached } from "@/lib/uas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function denied(message: string, status: number) {
  return new Response(message, {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!isSafeId(id)) return denied("Berkas tidak ditemukan.", 404);

  const session = await getSession();
  if (!session) return denied("Masuk dulu untuk membuka soal.", 401);

  if (session.role === "guru") {
    // Guru boleh meninjau PDF soal kapan saja, asalkan berkas memang ada di folder soal.
    if (!(await fileInFolder(id))) return denied("Berkas tidak ditemukan di folder soal.", 404);
  } else {
    let aktif;
    try {
      // TTL pendek agar soal langsung tertutup begitu guru menekan "Akhiri ujian".
      aktif = (await bacaRingkasCached(1500, 4000)).aktif;
    } catch {
      return denied("Status ujian tidak bisa diperiksa.", 503);
    }
    if (!aktif) return denied("Ujian belum dimulai atau sudah diakhiri.", 403);
    if (activeMismatch(aktif.id, id)) return denied("Berkas ini bukan soal ujian yang sedang berlangsung.", 403);
  }

  try {
    const meta = await getDrivePdfMeta(id);
    const size = Number(meta.size);
    if (!Number.isFinite(size) || size <= 0) return denied("Ukuran berkas tidak terbaca.", 502);

    const headers = new Headers({
      "Content-Type": "application/pdf",
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    });

    const rangeHeader = request.headers.get("range");
    if (!rangeHeader) {
      const full = await downloadDriveRange(id, { start: 0, end: size - 1 });
      headers.set("Content-Length", String(full.length));
      return new Response(full.body, { status: 200, headers });
    }

    const parsed = parseRange(rangeHeader, size);
    if (!parsed || "invalid" in parsed) {
      headers.set("Content-Range", `bytes */${size}`);
      return new Response(null, { status: 416, headers });
    }

    const part = await downloadDriveRange(id, parsed);
    headers.set("Content-Length", String(part.length));
    headers.set("Content-Range", `bytes ${parsed.start}-${parsed.end}/${size}`);
    return new Response(part.body, { status: 206, headers });
  } catch {
    return denied("Soal gagal diambil dari Google Drive.", 502);
  }
}

function activeMismatch(activeId: string, fileId: string) {
  return activeId !== fileId;
}
