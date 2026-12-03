import { ensurePdf, isFileAllowed, pdfResponse } from "@/lib/pdf-cache";
import { getSettings } from "@/lib/settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!(await isFileAllowed(id))) {
    return new Response("Berkas tidak ditemukan.", { status: 404 });
  }

  try {
    const filePath = await ensurePdf(id);
    const settings = await getSettings();
    const file = settings.files.find((item) => item.id === id);
    const download = new URL(request.url).searchParams.get("dl") === "1";
    return pdfResponse(filePath, request, download ? file?.name ?? "soal.pdf" : undefined);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Gagal mengambil PDF dari Google Drive.";
    return new Response(message, { status: 502 });
  }
}
