import fs from "fs/promises";
import { cachePath, isFileAllowed, pdfResponse, proxyPdf } from "@/lib/pdf-cache";
import { getSettings } from "@/lib/settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!(await isFileAllowed(id))) {
    return new Response("Berkas tidak ditemukan.", { status: 404 });
  }

  try {
    const filePath = cachePath(id);
    try {
      await fs.access(filePath);
    } catch {
      return proxyPdf(id, request);
    }
    const settings = await getSettings();
    const file = settings.files.find((item) => item.id === id);
    const download = new URL(request.url).searchParams.get("dl") === "1";
    return pdfResponse(filePath, request, download ? file?.name ?? "soal.pdf" : undefined);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Gagal mengambil PDF dari Google Drive.";
    return new Response(message, { status: 502 });
  }
}
