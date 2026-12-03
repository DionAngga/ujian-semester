import { redirect } from "next/navigation";
import { StudentShell } from "@/components/StudentShell";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function RuangSiswaLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session || session.role !== "siswa") {
    redirect(session?.role === "guru" ? "/guru" : "/siswa/login");
  }

  return (
    <StudentShell name={session.name} className={session.className}>
      {children}
    </StudentShell>
  );
}
