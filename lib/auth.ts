import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import fs from "fs/promises";
import path from "path";
import { dataPath } from "./data-path";
import { readRoster, refreshRoster } from "./siswa-roster";

const COOKIE = "banksoal_session";
const AUTH_PATH = dataPath("auth.json");

function activeSecret(fileSecret: string) {
  if (process.env.VERCEL) return process.env.SESSION_SECRET || "bank-soal-vercel-session";
  return fileSecret;
}
const MAX_AGE_SEC = 60 * 60 * 12;

export const INITIAL_USERNAME = "guru";
export const INITIAL_PASSWORD = "guru123";

export type Role = "guru" | "siswa";

export type Session = {
  username: string;
  role: Role;
  name: string;
  className: string;
};

type AuthFile = {
  username: string;
  passwordHash: string;
  sessionSecret: string;
  passwordChanged: boolean;
};

type SessionPayload = {
  u: string;
  role?: Role;
  exp: number;
};

let chain: Promise<unknown> = Promise.resolve();

function locked<T>(fn: () => Promise<T>): Promise<T> {
  const run = chain.then(fn, fn);
  chain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

function hashPassword(password: string, salt = randomBytes(16).toString("hex")) {
  const hash = scryptSync(password, salt, 32).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const actual = scryptSync(password, salt, 32);
  const expected = Buffer.from(hash, "hex");
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

async function createDefaultAuth(): Promise<AuthFile> {
  const auth: AuthFile = {
    username: INITIAL_USERNAME,
    passwordHash: hashPassword(INITIAL_PASSWORD),
    sessionSecret: randomBytes(32).toString("hex"),
    passwordChanged: false,
  };
  await fs.mkdir(path.dirname(AUTH_PATH), { recursive: true });
  await fs.writeFile(AUTH_PATH, JSON.stringify(auth, null, 2), "utf8");
  return auth;
}

export async function readAuth(): Promise<AuthFile> {
  return locked(async () => {
    try {
      const raw = await fs.readFile(AUTH_PATH, "utf8");
      const parsed = JSON.parse(raw) as AuthFile;
      if (!parsed.username || !parsed.passwordHash || !parsed.sessionSecret) {
        return createDefaultAuth();
      }
      return parsed;
    } catch {
      return createDefaultAuth();
    }
  });
}

async function writeAuth(auth: AuthFile) {
  return locked(async () => {
    await fs.mkdir(path.dirname(AUTH_PATH), { recursive: true });
    await fs.writeFile(AUTH_PATH, JSON.stringify(auth, null, 2), "utf8");
  });
}

function sign(payload: SessionPayload, secret: string) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${sig}`;
}

function verifyToken(token: string, secret: string): SessionPayload | null {
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = createHmac("sha256", secret).update(body).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as SessionPayload;
    if (!payload.u || typeof payload.exp !== "number" || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function getSession(): Promise<Session | null> {
  try {
    const jar = await cookies();
    const token = jar.get(COOKIE)?.value;
    if (!token) return null;
    const [auth, roster] = await Promise.all([readAuth(), readRoster()]);
    const asGuru = verifyToken(token, activeSecret(auth.sessionSecret));
    if (asGuru && asGuru.u === auth.username && asGuru.role !== "siswa") {
      return { username: auth.username, role: "guru", name: "Guru", className: "" };
    }
    const asSiswa = verifyToken(token, activeSecret(roster.sessionSecret));
    if (!asSiswa || asSiswa.role === "guru") return null;
    let students = roster.students;
    const age = roster.fetchedAt ? Date.now() - Date.parse(roster.fetchedAt) : Number.POSITIVE_INFINITY;
    if (!students.some((student) => student.no === asSiswa.u) || age > 60_000) {
      try {
        students = (await refreshRoster()).students;
      } catch {
        students = roster.students;
      }
    }
    const student = students.find((item) => item.no === asSiswa.u);
    if (!student) return null;
    return { username: student.no, role: "siswa", name: student.nama, className: student.kelas };
  } catch {
    return null;
  }
}

export async function createSessionToken(username: string, role: Role) {
  const secret = activeSecret(role === "guru" ? (await readAuth()).sessionSecret : (await readRoster()).sessionSecret);
  return sign({ u: username, role, exp: Date.now() + MAX_AGE_SEC * 1000 }, secret);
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

export async function changePassword(currentPassword: string, newPassword: string) {
  const auth = await readAuth();
  if (!verifyPassword(currentPassword, auth.passwordHash)) {
    return { ok: false as const, error: "Kata sandi sekarang salah." };
  }
  if (newPassword.length < 6) {
    return { ok: false as const, error: "Kata sandi baru minimal 6 karakter." };
  }
  auth.passwordHash = hashPassword(newPassword);
  auth.passwordChanged = true;
  auth.sessionSecret = randomBytes(32).toString("hex");
  await writeAuth(auth);
  return { ok: true as const };
}
