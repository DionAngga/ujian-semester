import type { Metadata } from "next";
import { DashboardGuru } from "@/components/DashboardGuru";
import { errorMessage } from "@/lib/config";
import { bacaMonitor, type MonitorData } from "@/lib/monitor";

export const metadata: Metadata = { title: "Dashboard guru" };

export const dynamic = "force-dynamic";

export default async function GuruPage() {
  let awal: MonitorData | null = null;
  let errorAwal = "";
  try {
    awal = await bacaMonitor();
  } catch (error) {
    errorAwal = errorMessage(error, "Data belum bisa dibaca dari Spreadsheet.");
  }
  return <DashboardGuru awal={awal} errorAwal={errorAwal} />;
}
