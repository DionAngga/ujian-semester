import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { bacaRingkasCached } from "@/lib/uas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session || session.role !== "siswa") {
    return NextResponse.json({ error: "Masuk sebagai siswa dulu." }, { status: 401 });
  }
  try {
    const ringkas = await bacaRingkasCached();
    return NextResponse.json(ringkas);
  } catch {
    return NextResponse.json({ error: "Status ujian belum bisa dibaca." }, { status: 503 });
  }
}
