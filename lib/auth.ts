import { createHmac, scryptSync, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { guruPassword, guruUsername, sessionSecret } from "./config";

const COOKIE = "banksoal_sesi";
const MAX_AGE_SEC = 60 * 60 * 12;

export type Role = "guru" | "siswa";

export type Session =
  | { role: "guru"; username: string; name: string; no: string }
  | { role: "siswa"; username: string; name: string; no: string; kelas: string };

type SessionPayload = {
  role: Role;
  no: string;
  nama: string;
  kelas?: string;
  exp: number;
};

export function verifyPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  let actual: Buffer;
  let expected: Buffer;
  try {
    actual = scryptSync(password, salt, 32);
    expected = Buffer.from(hash, "hex");
  } catch {
    return false;
  }
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

function safeEqualText(a: string, b: string) {
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function verifyGuru(username: string, password: string) {
  if (username.trim() !== guruUsername()) return false;
  const stored = guruPassword();
  // SEMENTARA: nilai tanpa ":" dianggap kata sandi polos, belum hash scrypt.
  if (!stored.includes(":")) return safeEqualText(password, stored);
  return verifyPassword(password, stored);
}

function sign(payload: SessionPayload) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = createHmac("sha256", sessionSecret()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

function verifyToken(token: string): SessionPayload | null {
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = createHmac("sha256", sessionSecret()).update(body).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as SessionPayload;
    if (!payload.role || !payload.no || !payload.nama || typeof payload.exp !== "number") return null;
    if (payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function getSession(): Promise<Session | null> {
  try {
    const token = (await cookies()).get(COOKIE)?.value;
    if (!token) return null;
    const payload = verifyToken(token);
    if (!payload) return null;
    if (payload.role === "guru") {
      return { role: "guru", username: payload.no, name: payload.nama, no: payload.no };
    }
    return {
      role: "siswa",
      username: payload.no,
      name: payload.nama,
      no: payload.no,
      kelas: payload.kelas ?? "",
    };
  } catch {
    return null;
  }
}

export type SessionInput =
  | { role: "guru"; name: string; no: string }
  | { role: "siswa"; name: string; no: string; kelas: string };

export async function createSessionToken(session: SessionInput) {
  const payload: SessionPayload = {
    role: session.role,
    no: session.no,
    nama: session.name,
    exp: Date.now() + MAX_AGE_SEC * 1000,
  };
  if (session.role === "siswa") payload.kelas = session.kelas;
  return sign(payload);
}

export function sessionCookie(token: string) {
  return {
    name: COOKIE,
    value: token,
    options: {
      httpOnly: true,
      sameSite: "lax" as const,
      path: "/",
      secure: process.env.NODE_ENV === "production",
      maxAge: MAX_AGE_SEC,
    },
  };
}

export function clearSessionCookie() {
  return {
    name: COOKIE,
    value: "",
    options: {
      httpOnly: true,
      sameSite: "lax" as const,
      path: "/",
      secure: process.env.NODE_ENV === "production",
      maxAge: 0,
    },
  };
}
