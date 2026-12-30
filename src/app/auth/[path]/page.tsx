import { redirect } from "next/navigation";
import { LoginForm } from "@/app/auth/login-form";

/**
 * Doar autentificarea. Conturile le face administratorul, tot el resetează parola,
 * iar celelalte ecrane Neon Auth (înregistrare, parolă uitată) nu au ce căuta aici.
 */
export default async function AuthPage({
  params,
}: {
  params: Promise<{ path: string }>;
}) {
  const { path } = await params;
  if (path !== "sign-in") redirect("/auth/sign-in");

  return (
    <main className="auth-shell flex min-h-screen items-center justify-center bg-(--c-bg) px-4 py-10">
      <LoginForm />
    </main>
  );
}
