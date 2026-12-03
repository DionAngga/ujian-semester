import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { parseFolderId } from "@/lib/materi";
import { getSettings, updateSettings, type Settings } from "@/lib/settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PUT(request: Request) {
  const session = await getSession();
  if (!session || session.role !== "guru") {
    return NextResponse.json({ error: "Masuk sebagai guru dulu." }, { status: 401 });
  }

  let body: Partial<Settings> & { driveFolderUrl?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }

  const folderSource = body.driveFolderUrl ?? body.driveFolderId ?? "";
  const driveFolderId = parseFolderId(String(folderSource));
  if (!driveFolderId) {
    return NextResponse.json({ error: "Tautan folder Google Drive tidak valid." }, { status: 400 });
  }

  const saved = await updateSettings({
    title: body.title,
    schoolName: body.schoolName,
    announcement: body.announcement,
    driveFolderId,
    hiddenIds: body.hiddenIds,
  });

  return NextResponse.json({ settings: saved });
}

export async function GET() {
  const settings = await getSettings();
  return NextResponse.json({
    title: settings.title,
    schoolName: settings.schoolName,
    announcement: settings.announcement,
    lastSync: settings.lastSync,
  });
}
