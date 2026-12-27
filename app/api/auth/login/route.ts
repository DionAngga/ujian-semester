import { NextResponse } from "next/server";
import { createSessionToken, sessionCookie, verifyGuru } from "@/lib/auth";
import { errorMessage } from "@/lib/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: { username?: string; password?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }

  const username = String(body.username ?? "").trim();
  const password = String(body.password ?? "");

  try {
    if (!verifyGuru(username, password)) {
      return NextResponse.json({ error: "Nama pengguna atau kata sandi salah." }, { status: 401 });
    }
    const token = await createSessionToken({ role: "guru", name: "Guru", no: username });
    const cookie = sessionCookie(token);
    const response = NextResponse.json({ ok: true });
    response.cookies.set(cookie.name, cookie.value, cookie.options);
    return response;
  } catch (error) {
    return NextResponse.json({ error: errorMessage(error, "Login guru belum dikonfigurasi.") }, { status: 500 });
  }
}
