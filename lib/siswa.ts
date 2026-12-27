import { createHash, timingSafeEqual } from "crypto";
import { dataRows, getRange } from "./sheets";

export type Siswa = {
  no: string;
  nama: string;
  kelas: string;
};

export type SiswaDenganPassword = Siswa & { password: string };

function clean(value: unknown, max: number) {
  return String(value ?? "")
    .replace(/[\u0000-\u001f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

export function siswaDariSheet(cells: string[]): SiswaDenganPassword | null {
  const no = clean(cells[0], 40);
  const nama = clean(cells[1], 80);
  const kelas = clean(cells[2], 40);
  const password = String(cells[3] ?? "").replace(/[\u0000-\u001f]/g, "").trim().slice(0, 200);
  if (!no || !nama || !password) return null;
  return { no, nama, kelas, password };
}

export function parseSiswaRows(rows: string[][]): SiswaDenganPassword[] {
  const data = dataRows("Siswa", rows);
  const seen = new Set<string>();
  const students: SiswaDenganPassword[] = [];
  for (const item of data) {
    const student = siswaDariSheet(item.cells);
    if (!student || seen.has(student.no.toLowerCase())) continue;
    seen.add(student.no.toLowerCase());
    students.push(student);
  }
  return students;
}

export async function bacaSiswa(): Promise<SiswaDenganPassword[]> {
  return parseSiswaRows(await getRange("Siswa"));
}

export function cariSiswa(students: SiswaDenganPassword[], input: string) {
  const key = input.trim().toLowerCase();
  if (!key) return null;
  return (
    students.find((student) => student.no.toLowerCase() === key) ??
    students.find((student) => student.nama.toLowerCase() === key) ??
    null
  );
}

function samaPersis(a: string, b: string) {
  const left = createHash("sha256").update(a, "utf8").digest();
  const right = createHash("sha256").update(b, "utf8").digest();
  return timingSafeEqual(left, right);
}

export async function loginSiswa(username: string, password: string) {
  const students = await bacaSiswa();
  const student = cariSiswa(students, username);
  if (!student || !password || !samaPersis(student.password, password)) return null;
  return { no: student.no, nama: student.nama, kelas: student.kelas };
}

export function siswaPublik(students: SiswaDenganPassword[]): Siswa[] {
  return students.map(({ no, nama, kelas }) => ({ no, nama, kelas }));
}
