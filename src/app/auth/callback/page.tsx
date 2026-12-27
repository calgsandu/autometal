import { AuthCallback } from "@/app/auth/auth-callback";
import { AuthShell } from "@/app/auth/auth-shell";

export const dynamic = "force-dynamic";

export default function AuthCallbackPage() {
  return (
    <AuthShell>
      <AuthCallback />
    </AuthShell>
  );
}
