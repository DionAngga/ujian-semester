import { NextResponse } from "next/server";
import { createSessionToken, sessionCookie } from "@/lib/auth";
import { loginSiswa } from "@/lib/siswa-roster";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: { username?: string; password?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }

  const result = await loginSiswa(body.username ?? "", body.password ?? "");
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.error.includes("tidak bisa dibaca") ? 503 : 401 });
  }

  const token = await createSessionToken(result.student.no, "siswa");
  const cookie = sessionCookie(token);
  const response = NextResponse.json({ ok: true, name: result.student.nama });
  response.cookies.set(cookie.name, cookie.value, cookie.options);
  return response;
}
