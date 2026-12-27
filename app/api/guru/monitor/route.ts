import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { errorMessage } from "@/lib/config";
import { bacaMonitor } from "@/lib/monitor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session || session.role !== "guru") {
    return NextResponse.json({ error: "Masuk sebagai guru dulu." }, { status: 401 });
  }

  try {
    return NextResponse.json(await bacaMonitor());
  } catch (error) {
    return NextResponse.json({ error: errorMessage(error, "Data pemantauan belum bisa dibaca.") }, { status: 503 });
  }
}
