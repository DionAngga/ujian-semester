import { appendRow, appendRows, batchUpdateRows, dataRows, getRange, updateRow, type SheetRow } from "./sheets";

export const STATUS_UJIAN = ["Menunggu", "Berlangsung", "Selesai"] as const;
export const STATUS_SISWA = ["Belum mulai", "Mengerjakan", "Keluar layar", "Selesai"] as const;

export type StatusUjian = (typeof STATUS_UJIAN)[number];
export type StatusSiswa = (typeof STATUS_SISWA)[number];

export type Ujian = {
  id: string;
  judul: string;
  status: StatusUjian;
  row: number;
};

export type StatusBaris = {
  idUjian: string;
  no: string;
  status: StatusSiswa;
  jumlahKeluar: number;
  totalDetik: number;
  updateTerakhir: string;
  row: number;
};

export type StatusTampil = {
  no: string;
  nama: string;
  kelas: string;
  status: StatusSiswa;
  jumlahKeluar: number;
  totalDetik: number;
  updateTerakhir: string | null;
};

export type LogBaris = {
  waktu: string;
  idUjian: string;
  no: string;
  kejadian: string;
};

function statusUjian(value: string): StatusUjian {
  return STATUS_UJIAN.includes(value as StatusUjian) ? (value as StatusUjian) : "Menunggu";
}

function statusSiswa(value: string): StatusSiswa {
  return STATUS_SISWA.includes(value as StatusSiswa) ? (value as StatusSiswa) : "Belum mulai";
}

function waktu(value: string) {
  const at = Date.parse(value);
  return Number.isFinite(at) ? at : 0;
}

function angka(value: string) {
  const number = Number(String(value).replace(/[^0-9-]/g, ""));
  return Number.isFinite(number) && number > 0 ? Math.floor(number) : 0;
}

export function parseUjianRows(rows: string[][]): Ujian[] {
  return dataRows("Ujian", rows)
    .map((item) => ({
      id: item.cells[0]?.trim() ?? "",
      judul: item.cells[1]?.trim() ?? "",
      status: statusUjian(item.cells[2]?.trim() ?? ""),
      row: item.row,
    }))
    .filter((item) => item.id);
}

export async function bacaUjian(): Promise<Ujian[]> {
  return parseUjianRows(await getRange("Ujian"));
}

export function ujianAktif(daftar: Ujian[]) {
  return daftar.find((item) => item.status === "Berlangsung") ?? null;
}

export async function bacaUjianAktif() {
  return ujianAktif(await bacaUjian());
}

export type UjianRingkas = {
  id: string;
  judul: string;
};

export type Ringkas = {
  aktif: UjianRingkas | null;
  selesai: UjianRingkas | null;
};

type RingkasCache = { at: number; data: Ringkas };

const store = globalThis as typeof globalThis & { __bankSoalUjianCache?: RingkasCache | undefined };

const CACHE_TTL_MS = 4000;

function invalidateUjianCache() {
  store.__bankSoalUjianCache = undefined;
}

// Cache singkat per instance agar polling banyak siswa tidak menghabiskan kuota Google Sheets.
// Jika pembacaan gagal, data terakhir dipakai paling lama 8 detik.
export async function bacaRingkasCached(ttlMs = CACHE_TTL_MS, staleMs = 8000): Promise<Ringkas> {
  const cached = store.__bankSoalUjianCache;
  if (cached && Date.now() - cached.at < ttlMs) return cached.data;
  try {
    const daftar = await bacaUjian();
    const aktif = ujianAktif(daftar);
    const terakhir = [...daftar].filter((item) => item.status === "Selesai").sort((a, b) => b.row - a.row)[0] ?? null;
    const data: Ringkas = {
      aktif: aktif ? { id: aktif.id, judul: aktif.judul } : null,
      selesai: terakhir ? { id: terakhir.id, judul: terakhir.judul } : null,
    };
    store.__bankSoalUjianCache = { at: Date.now(), data };
    return data;
  } catch (error) {
    if (cached && Date.now() - cached.at < staleMs) return cached.data;
    throw error;
  }
}

export async function bacaUjianAktifCached() {
  return (await bacaRingkasCached()).aktif;
}

export async function mulaiUjian(id: string, judul: string, nomorSiswa: string[] = []) {
  const daftar = await bacaUjian();
  const existing = daftar.find((item) => item.id === id);
  const sekarang = new Date().toISOString();

  const selesai = daftar.filter((item) => item.status === "Berlangsung" && item.id !== id);
  for (const item of selesai) await tutupBarisUjian(item);

  if (existing) {
    await updateRow("Ujian", existing.row, [existing.id, existing.judul || judul, "Berlangsung"], 3);
  } else {
    await appendRow("Ujian", [id, judul, "Berlangsung"], 3);
  }

  const statusRows = dataRows("Status", await getRange("Status")).filter((item) => item.cells[0]?.trim() === id);
  await batchUpdateRows(
    "Status",
    statusRows.map((item) => ({
      row: item.row,
      values: [id, item.cells[1] ?? "", "Belum mulai", 0, 0, sekarang],
    })),
    6,
  );

  // Siapkan baris Status untuk siswa yang belum punya baris pada ujian ini.
  const sudahAda = new Set(statusRows.map((item) => (item.cells[1] ?? "").trim()));
  const baru = nomorSiswa.filter((no) => no && !sudahAda.has(no));
  await appendRows(
    "Status",
    baru.map((no) => [id, no, "Belum mulai", 0, 0, sekarang]),
    6,
  );

  await appendRow("Log", [sekarang, id, "", "Mulai ujian"], 4);
  invalidateUjianCache();
  return { id, judul: existing?.judul || judul, status: "Berlangsung" as const };
}

export async function akhiriUjian() {
  const aktif = await bacaUjianAktif();
  if (!aktif) return null;
  await tutupBarisUjian(aktif);
  return { id: aktif.id, judul: aktif.judul, status: "Selesai" as const };
}

async function tutupBarisUjian(ujian: Ujian) {
  const sekarang = new Date().toISOString();
  await updateRow("Ujian", ujian.row, [ujian.id, ujian.judul, "Selesai"], 3);

  const rows = dataRows("Status", await getRange("Status")).filter((item) => item.cells[0]?.trim() === ujian.id);
  const updates = rows.map((item) => {
    const status = statusSiswa(item.cells[2]?.trim() ?? "");
    const mulai = waktu(item.cells[5] ?? "");
    const tambahan = status === "Keluar layar" && mulai ? Math.max(0, Math.round((Date.now() - mulai) / 1000)) : 0;
    const total = angka(item.cells[4] ?? "") + tambahan;
    const finalStatus = status === "Belum mulai" ? "Belum mulai" : "Selesai";
    return {
      row: item.row,
      values: [ujian.id, item.cells[1] ?? "", finalStatus, angka(item.cells[3] ?? ""), total, status === "Belum mulai" ? item.cells[5] ?? "" : sekarang],
    };
  });
  await batchUpdateRows("Status", updates, 6);
  await appendRow("Log", [sekarang, ujian.id, "", "Akhiri ujian"], 4);
}

export function parseStatusRows(rows: string[][], idUjian: string): StatusBaris[] {
  return dataRows("Status", rows)
    .filter((item) => item.cells[0]?.trim() === idUjian)
    .map((item) => ({
      idUjian,
      no: item.cells[1]?.trim() ?? "",
      status: statusSiswa(item.cells[2]?.trim() ?? ""),
      jumlahKeluar: angka(item.cells[3] ?? ""),
      totalDetik: angka(item.cells[4] ?? ""),
      updateTerakhir: item.cells[5] ?? "",
      row: item.row,
    }))
    .filter((item) => item.no);
}

export async function bacaStatus(idUjian: string): Promise<StatusBaris[]> {
  return parseStatusRows(await getRange("Status"), idUjian);
}

export function gabungStatus(
  students: { no: string; nama: string; kelas: string }[],
  rows: StatusBaris[],
  ujianSelesai: boolean,
): StatusTampil[] {
  const map = new Map(rows.map((item) => [item.no, item]));
  return students
    .map((student) => {
      const row = map.get(student.no);
      const status = row?.status ?? "Belum mulai";
      return {
        no: student.no,
        nama: student.nama,
        kelas: student.kelas,
        status: (ujianSelesai && status === "Keluar layar" ? "Selesai" : status) as StatusSiswa,
        jumlahKeluar: row?.jumlahKeluar ?? 0,
        totalDetik: row?.totalDetik ?? 0,
        updateTerakhir: row?.updateTerakhir ?? null,
      };
    })
    .sort((a, b) => a.no.localeCompare(b.no, "id", { numeric: true }));
}

function temukan(rows: SheetRow[], id: string, no: string) {
  return rows.find((item) => item.cells[0]?.trim() === id && item.cells[1]?.trim() === no) ?? null;
}

async function barisStatus(id: string) {
  return dataRows("Status", await getRange("Status")).filter((item) => item.cells[0]?.trim() === id);
}

export async function tandaiMasuk(id: string, no: string) {
  const now = new Date().toISOString();
  const target = temukan(await barisStatus(id), id, no);
  if (!target) {
    await appendRow("Status", [id, no, "Mengerjakan", 0, 0, now], 6);
    await appendRow("Log", [now, id, no, "Masuk ujian"], 4);
    return;
  }
  const status = statusSiswa(target.cells[2]?.trim() ?? "");
  if (status === "Mengerjakan" || status === "Selesai") return;
  let totalDetik = angka(target.cells[4] ?? "");
  if (status === "Keluar layar") {
    const mulai = waktu(target.cells[5] ?? "");
    if (mulai) totalDetik += Math.max(0, Math.round((Date.now() - mulai) / 1000));
  }
  await updateRow("Status", target.row, [id, no, "Mengerjakan", angka(target.cells[3] ?? ""), totalDetik, now], 6);
  await appendRow("Log", [now, id, no, "Masuk ujian"], 4);
}

export async function catatKeluar(id: string, no: string) {
  const now = new Date().toISOString();
  const target = temukan(await barisStatus(id), id, no);
  if (!target) {
    await appendRow("Status", [id, no, "Keluar layar", 1, 0, now], 6);
  } else {
    const status = statusSiswa(target.cells[2]?.trim() ?? "");
    if (status === "Keluar layar" || status === "Selesai") return { baru: false };
    await updateRow(
      "Status",
      target.row,
      [id, no, "Keluar layar", angka(target.cells[3] ?? "") + 1, angka(target.cells[4] ?? ""), now],
      6,
    );
  }
  await appendRow("Log", [now, id, no, "Keluar layar"], 4);
  return { baru: true };
}

export async function catatKembali(id: string, no: string) {
  const now = new Date();
  const target = temukan(await barisStatus(id), id, no);
  if (!target) return 0;
  const status = statusSiswa(target.cells[2]?.trim() ?? "");
  if (status !== "Keluar layar") return 0;
  const mulai = waktu(target.cells[5] ?? "");
  const detik = mulai ? Math.max(0, Math.round((now.getTime() - mulai) / 1000)) : 0;
  const total = angka(target.cells[4] ?? "") + detik;
  await updateRow("Status", target.row, [id, no, "Mengerjakan", angka(target.cells[3] ?? ""), total, now.toISOString()], 6);
  await appendRow("Log", [now.toISOString(), id, no, `Kembali ke layar (${detik} detik)`], 4);
  return detik;
}

export function parseLogRows(rows: string[][], idUjian: string, limit = 40): LogBaris[] {
  const items = dataRows("Log", rows)
    .map((item) => ({
      waktu: item.cells[0] ?? "",
      idUjian: item.cells[1]?.trim() ?? "",
      no: item.cells[2]?.trim() ?? "",
      kejadian: item.cells[3]?.trim() ?? "",
    }))
    .filter((item) => item.idUjian === idUjian);
  return items.slice(-limit).reverse();
}

export async function bacaLog(idUjian: string, limit = 40): Promise<LogBaris[]> {
  return parseLogRows(await getRange("Log"), idUjian, limit);
}
