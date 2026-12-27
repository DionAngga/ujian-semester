import { googleConfig } from "./config";
import { googleJson } from "./google";

const BASE = "https://sheets.googleapis.com/v4/spreadsheets";

export type SheetRow = {
  row: number;
  cells: string[];
};

export const SHEET_TABS = ["Siswa", "Ujian", "Status", "Log"] as const;
export type SheetTab = (typeof SHEET_TABS)[number];

export const TAB_HEADERS: Record<SheetTab, string[]> = {
  Siswa: ["no", "nama", "kelas", "password"],
  Ujian: ["id_ujian", "judul", "status"],
  Status: ["id_ujian", "no", "status", "jumlah_keluar", "total_detik", "update_terakhir"],
  Log: ["waktu", "id_ujian", "no", "kejadian"],
};

function sheetUrl(suffix: string) {
  const { spreadsheetId } = googleConfig();
  return `${BASE}/${encodeURIComponent(spreadsheetId)}/${suffix}`;
}

function cell(value: unknown) {
  if (value == null) return "";
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return String(value);
}

function normalizeValues(values: unknown[] | undefined) {
  if (!values) return [];
  return values.map(cell);
}

function friendlyError(tab: string, error: unknown): never {
  const message = error instanceof Error ? error.message : "";
  if (message.includes("Unable to parse range") || message.includes("not found")) {
    throw new Error(`Tab "${tab}" belum ada di Spreadsheet. Lihat README untuk susunan tab.`);
  }
  throw error;
}

export async function getRange(tab: SheetTab, range = "A1:Z") {
  try {
    const data = await googleJson<{ values?: unknown[][] }>(
      sheetUrl(`values/${encodeURIComponent(`${tab}!${range}`)}?valueRenderOption=UNFORMATTED_VALUE`),
    );
    return (data.values ?? []).map(normalizeValues);
  } catch (error) {
    friendlyError(tab, error);
  }
}

export async function batchGetTabs(tabs: SheetTab[]) {
  const ranges = tabs.map((tab) => encodeURIComponent(`${tab}!A1:Z`)).join("&ranges=");
  const data = await googleJson<{ valueRanges?: { values?: unknown[][] }[] }>(
    sheetUrl(`values:batchGet?ranges=${ranges}&valueRenderOption=UNFORMATTED_VALUE`),
  );
  const output = new Map<SheetTab, string[][]>();
  tabs.forEach((tab, index) => {
    const values = data.valueRanges?.[index]?.values ?? [];
    output.set(tab, values.map(normalizeValues));
  });
  return output;
}

export function validateHeader(tab: SheetTab, rows: string[][]) {
  const expected = TAB_HEADERS[tab];
  const actual = (rows[0] ?? []).map((value) => value.trim().toLowerCase());
  const matches = expected.every((header, index) => actual[index] === header);
  if (!matches) {
    throw new Error(
      `Tab "${tab}" harus diawali kolom: ${expected.join(", ")}. Periksa urutan judul kolom di Spreadsheet.`,
    );
  }
  return rows.slice(1);
}

export function dataRows(tab: SheetTab, rows: string[][]): SheetRow[] {
  const body = validateHeader(tab, rows);
  const output: SheetRow[] = [];
  body.forEach((cells, index) => {
    if (cells.some((value) => value.trim() !== "")) {
      output.push({ row: index + 2, cells });
    }
  });
  return output;
}

function columnLetter(count: number) {
  let value = count;
  let result = "";
  while (value > 0) {
    const remainder = (value - 1) % 26;
    result = String.fromCharCode(65 + remainder) + result;
    value = Math.floor((value - 1) / 26);
  }
  return result || "A";
}

export type RowUpdate = {
  row: number;
  values: (string | number)[];
};

export async function batchUpdateRows(tab: SheetTab, updates: RowUpdate[], columns: number) {
  if (!updates.length) return;
  const lastColumn = columnLetter(columns);
  const data = updates.map((item) => ({
    range: `${tab}!A${item.row}:${lastColumn}${item.row}`,
    values: [item.values],
  }));
  await googleJson(sheetUrl("values:batchUpdate"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ valueInputOption: "RAW", data }),
  });
}

export async function updateRow(tab: SheetTab, row: number, values: (string | number)[], columns = values.length) {
  return batchUpdateRows(tab, [{ row, values }], columns);
}

export async function appendRow(tab: SheetTab, values: (string | number)[], columns = values.length) {
  return appendRows(tab, [values], columns);
}

export async function appendRows(tab: SheetTab, rows: (string | number)[][], columns: number) {
  if (!rows.length) return;
  const range = `${tab}!A1:${columnLetter(columns)}1`;
  await googleJson(sheetUrl(`values/${encodeURIComponent(range)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ values: rows }),
  });
}
