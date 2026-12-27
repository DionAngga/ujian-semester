import { NextResponse } from "next/server";
import { createSessionToken, sessionCookie } from "@/lib/auth";
import { loginSiswa } from "@/lib/siswa";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: { username?: string; password?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }

  try {
    const student = await loginSiswa(String(body.username ?? ""), String(body.password ?? ""));
    if (!student) {
      return NextResponse.json({ error: "Nomor atau kata sandi salah." }, { status: 401 });
    }
    const token = await createSessionToken({ role: "siswa", name: student.nama, no: student.no, kelas: student.kelas });
    const cookie = sessionCookie(token);
    const response = NextResponse.json({ ok: true, nama: student.nama });
    response.cookies.set(cookie.name, cookie.value, cookie.options);
    return response;
  } catch {
    return NextResponse.json({ error: "Daftar siswa belum bisa dibaca. Coba lagi." }, { status: 503 });
  }
}
