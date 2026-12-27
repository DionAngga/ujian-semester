import { listFolderPdfs, type DrivePdf } from "./drive";
import { batchGetTabs } from "./sheets";
import { parseSiswaRows, siswaPublik } from "./siswa";
import {
  gabungStatus,
  parseLogRows,
  parseStatusRows,
  parseUjianRows,
  type LogBaris,
  type StatusTampil,
} from "./uas";

export type MonitorData = {
  files: DrivePdf[];
  aktif: { id: string; judul: string } | null;
  terakhir: { id: string; judul: string } | null;
  siswa: StatusTampil[];
  log: LogBaris[];
  filesError: string;
};

export async function bacaMonitor(): Promise<MonitorData> {
  const [folder, tabs] = await Promise.all([
    listFolderPdfs()
      .then((files) => ({ files, error: "" }))
      .catch(() => ({ files: [] as DrivePdf[], error: "Daftar PDF di folder Google Drive belum bisa dibaca." })),
    batchGetTabs(["Siswa", "Ujian", "Status", "Log"]),
  ]);

  const publik = siswaPublik(parseSiswaRows(tabs.get("Siswa") ?? []));
  const daftarUjian = parseUjianRows(tabs.get("Ujian") ?? []);
  const aktif = daftarUjian.find((item) => item.status === "Berlangsung") ?? null;
  const terakhir = [...daftarUjian].filter((item) => item.status === "Selesai").sort((a, b) => b.row - a.row)[0] ?? null;

  if (aktif) {
    return {
      files: folder.files,
      aktif: { id: aktif.id, judul: aktif.judul },
      terakhir: null,
      siswa: gabungStatus(publik, parseStatusRows(tabs.get("Status") ?? [], aktif.id), false),
      log: parseLogRows(tabs.get("Log") ?? [], aktif.id),
      filesError: folder.error,
    };
  }

  return {
    files: folder.files,
    aktif: null,
    terakhir: terakhir ? { id: terakhir.id, judul: terakhir.judul } : null,
    siswa: terakhir
      ? gabungStatus(publik, parseStatusRows(tabs.get("Status") ?? [], terakhir.id), true)
      : gabungStatus(publik, [], false),
    log: terakhir ? parseLogRows(tabs.get("Log") ?? [], terakhir.id) : [],
    filesError: folder.error,
  };
}
