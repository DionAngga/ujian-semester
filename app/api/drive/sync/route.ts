import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { parseFolderId } from "@/lib/materi";
import { syncFolder } from "@/lib/pdf-cache";
import { getSettings } from "@/lib/settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || session.role !== "guru") {
    return NextResponse.json({ error: "Masuk sebagai guru dulu." }, { status: 401 });
  }

  let folderId = (await getSettings()).driveFolderId;
  try {
    const body = (await request.json()) as { driveFolderUrl?: string };
    if (body.driveFolderUrl) {
      const parsed = parseFolderId(body.driveFolderUrl);
      if (!parsed) {
        return NextResponse.json({ error: "Tautan folder Google Drive tidak valid." }, { status: 400 });
      }
      folderId = parsed;
    }
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }

  try {
    const settings = await syncFolder(folderId);
    return NextResponse.json({ settings });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Gagal menyinkronkan Google Drive.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
