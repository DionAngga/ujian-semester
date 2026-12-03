import { redirect } from "next/navigation";
import { SiswaLoginForm } from "@/components/SiswaLoginForm";
import { getSession } from "@/lib/auth";
import { readRoster, refreshRoster } from "@/lib/siswa-roster";

export const dynamic = "force-dynamic";

export default async function SiswaLoginPage() {
  const session = await getSession();
  if (session?.role === "siswa") redirect("/siswa");
  if (session?.role === "guru") redirect("/guru");
  let students = (await readRoster()).students;
  try {
    students = (await refreshRoster()).students;
  } catch {
    students = (await readRoster()).students;
  }
  return (
    <main className="mx-auto min-h-screen w-full max-w-6xl px-4 py-6 sm:px-6">
      <SiswaLoginForm students={students} />
    </main>
  );
}
