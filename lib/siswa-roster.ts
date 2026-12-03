import { createHash, randomBytes, timingSafeEqual } from "crypto";
import fs from "fs/promises";
import path from "path";
import { dataPath } from "./data-path";

export const DEFAULT_SHEET_ID = "1CEVGGLNooGMWuQcGHT_rlg08oPKr4ZyKML_PNQeSMLg";

export type PublicStudent = {
  no: string;
  nama: string;
  kelas: string;
};

type LiveStudent = PublicStudent & { password: string };

type RosterFile = {
  sessionSecret: string;
  sheetId: string;
  fetchedAt: string | null;
  students: PublicStudent[];
};

const ROSTER_PATH = dataPath("siswa.json");
const FRESH_MS = 60_000;

let chain: Promise<unknown> = Promise.resolve();
let inflight: Promise<RosterFile> | null = null;

function locked<T>(fn: () => Promise<T>): Promise<T> {
  const run = chain.then(fn, fn);
  chain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

function cleanCell(value: string, max: number) {
  return value.replace(/[\u0000-\u001f]/g, "").replace(/\s+/g, " ").trim().slice(0, max);
}

function sameText(a: string, b: string) {
  const left = createHash("sha256").update(a, "utf8").digest();
  const right = createHash("sha256").update(b, "utf8").digest();
  return timingSafeEqual(left, right);
}

function emptyRoster(sessionSecret: string): RosterFile {
  return {
    sessionSecret,
    sheetId: DEFAULT_SHEET_ID,
    fetchedAt: null,
    students: [],
  };
}

function publicStudents(value: unknown): PublicStudent[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const students: PublicStudent[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const row = item as Partial<PublicStudent>;
    const no = typeof row.no === "string" ? cleanCell(row.no, 40) : "";
    const nama = typeof row.nama === "string" ? cleanCell(row.nama, 80) : "";
    const kelas = typeof row.kelas === "string" ? cleanCell(row.kelas, 40) : "";
    if (!no || !nama || seen.has(no.toLowerCase())) continue;
    seen.add(no.toLowerCase());
    students.push({ no, nama, kelas });
  }
  return students;
}

export async function readRoster(): Promise<RosterFile> {
  return locked(async () => {
    try {
      const raw = await fs.readFile(ROSTER_PATH, "utf8");
      const parsed = JSON.parse(raw) as Partial<RosterFile> & { sessionSecret?: string };
      const sessionSecret = typeof parsed.sessionSecret === "string" && parsed.sessionSecret ? parsed.sessionSecret : randomBytes(32).toString("hex");
      return {
        sessionSecret,
        sheetId: DEFAULT_SHEET_ID,
        fetchedAt: typeof parsed.fetchedAt === "string" ? parsed.fetchedAt : null,
        students: publicStudents(parsed.students),
      };
    } catch {
      const roster = emptyRoster(randomBytes(32).toString("hex"));
      await fs.mkdir(path.dirname(ROSTER_PATH), { recursive: true });
      await fs.writeFile(ROSTER_PATH, JSON.stringify(roster, null, 2), "utf8");
      return roster;
    }
  });
}

async function writeRoster(roster: RosterFile) {
  return locked(async () => {
    await fs.mkdir(path.dirname(ROSTER_PATH), { recursive: true });
    await fs.writeFile(ROSTER_PATH, JSON.stringify(roster, null, 2), "utf8");
    return roster;
  });
}

function parseCsv(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const source = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    if (quoted) {
      if (char === '"') {
        if (source[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        cell += char;
      }
      continue;
    }
    if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (char !== "\r") {
      cell += char;
    }
  }
  if (cell.length || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((item) => item.some((value) => value.trim()));
}

function columnKey(header: string) {
  const name = header.trim().toLowerCase().replace(/\s+/g, " ");
  if (name === "no" || name === "nomor" || name === "nomor absen" || name === "nis") return "no";
  if (name === "nama" || name === "name") return "nama";
  if (name === "kelas" || name === "class" || name === "rombel") return "kelas";
  if (name === "password" || name === "kata sandi" || name === "sandi") return "password";
  return null;
}

function studentsFromCsv(text: string): LiveStudent[] {
  const rows = parseCsv(text);
  const header = rows[0] ?? [];
  const index: Partial<Record<"no" | "nama" | "kelas" | "password", number>> = {};
  header.forEach((cell, cellIndex) => {
    const key = columnKey(cell);
    if (key && index[key] == null) index[key] = cellIndex;
  });
  if (index.no == null || index.nama == null || index.password == null) {
    throw new Error("Kolom spreadsheet tidak lengkap.");
  }
  const seen = new Set<string>();
  const students: LiveStudent[] = [];
  for (const row of rows.slice(1)) {
    const no = cleanCell(row[index.no] ?? "", 40);
    const nama = cleanCell(row[index.nama] ?? "", 80);
    const kelas = cleanCell(index.kelas == null ? "" : (row[index.kelas] ?? ""), 40);
    const password = (row[index.password] ?? "").replace(/[\u0000-\u001f]/g, "").trim().slice(0, 200);
    if (!no || !nama || !password || seen.has(no.toLowerCase())) continue;
    seen.add(no.toLowerCase());
    students.push({ no, nama, kelas, password });
  }
  return students;
}

async function fetchLiveStudents() {
  const url = `https://docs.google.com/spreadsheets/d/${DEFAULT_SHEET_ID}/export?format=csv`;
  const response = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0" },
    cache: "no-store",
    redirect: "follow",
    signal: AbortSignal.timeout(20_000),
  });
  const text = await response.text();
  if (!response.ok || /<html/i.test(text.slice(0, 300)) || response.url.includes("accounts.google.com")) {
    throw new Error("Daftar siswa tidak bisa dibaca.");
  }
  return studentsFromCsv(text);
}

export function matchStudent<T extends PublicStudent>(students: T[], input: string) {
  const key = input.trim().toLowerCase();
  if (!key) return null;
  return students.find((student) => student.no.toLowerCase() === key) ?? students.find((student) => student.nama.toLowerCase() === key) ?? null;
}

export async function refreshRoster() {
  if (!inflight) {
    inflight = (async () => {
      const live = await fetchLiveStudents();
      const current = await readRoster();
      return writeRoster({
        sessionSecret: current.sessionSecret,
        sheetId: DEFAULT_SHEET_ID,
        fetchedAt: new Date().toISOString(),
        students: live.map(({ no, nama, kelas }) => ({ no, nama, kelas })),
      });
    })().finally(() => {
      inflight = null;
    });
  }
  return inflight;
}

export async function currentRoster() {
  const saved = await readRoster();
  const age = saved.fetchedAt ? Date.now() - Date.parse(saved.fetchedAt) : Number.POSITIVE_INFINITY;
  if (saved.students.length && age < FRESH_MS) return saved;
  try {
    return await refreshRoster();
  } catch {
    return saved;
  }
}

export async function loginSiswa(username: string, password: string) {
  let live: LiveStudent[];
  try {
    live = await fetchLiveStudents();
  } catch {
    return { ok: false as const, error: "Daftar siswa sedang tidak bisa dibaca. Coba lagi." };
  }
  const current = await readRoster();
  await writeRoster({
    sessionSecret: current.sessionSecret,
    sheetId: DEFAULT_SHEET_ID,
    fetchedAt: new Date().toISOString(),
    students: live.map(({ no, nama, kelas }) => ({ no, nama, kelas })),
  });
  const student = matchStudent(live, username);
  if (!student || !password || !sameText(student.password, password)) {
    return { ok: false as const, error: "Nomor atau kata sandi salah." };
  }
  return { ok: true as const, student: { no: student.no, nama: student.nama, kelas: student.kelas } };
}
