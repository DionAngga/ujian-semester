import { NextResponse } from "next/server";
import { createSessionToken, readAuth, sessionCookie, verifyPassword } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: { username?: string; password?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }

  const username = (body.username ?? "").trim();
  const password = body.password ?? "";
  const auth = await readAuth();

  if (username !== auth.username || !verifyPassword(password, auth.passwordHash)) {
    return NextResponse.json({ error: "Nama pengguna atau kata sandi salah." }, { status: 401 });
  }

  const token = await createSessionToken(auth.username, "guru");
  const cookie = sessionCookie(token);
  const response = NextResponse.json({ ok: true, passwordChanged: auth.passwordChanged });
  response.cookies.set(cookie.name, cookie.value, cookie.options);
  return response;
}
