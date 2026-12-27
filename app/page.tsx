import { redirect } from "next/navigation";
import { LoginPanel } from "@/components/LoginPanel";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getSession();
  if (session?.role === "guru") redirect("/guru");
  if (session?.role === "siswa") redirect("/siswa");
  return (
    <main className="flex min-h-screen w-full items-center justify-center px-4 py-10 sm:px-6">
      <LoginPanel />
    </main>
  );
}
