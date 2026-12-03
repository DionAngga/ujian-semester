import { redirect } from "next/navigation";
import { LoginForm } from "@/components/LoginForm";
import { getSession, readAuth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const session = await getSession();
  if (session?.role === "guru") redirect("/guru");
  if (session?.role === "siswa") redirect("/siswa");
  const auth = await readAuth();
  return <LoginForm showHint={!auth.passwordChanged} />;
}
