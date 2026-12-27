import Link from "next/link";
import { authPrimaryCls, authSecondaryCls } from "../../auth-shell";
import { TwoFactorShell } from "../two-factor-shell";

export default function TwoFactorErrorPage() {
  return (
    <TwoFactorShell
      title="Autentificarea nu a putut fi finalizată"
      description="Sesiunea nu a putut fi verificată în acest moment. Poți încerca din nou sau poți începe o autentificare nouă."
    >
      <div className="grid gap-3">
        <Link
          href="/auth/2fa/continue"
          className={authPrimaryCls}
        >
          Încearcă din nou
        </Link>
        <Link
          href="/auth/sign-in"
          className={authSecondaryCls}
        >
          Autentificare nouă
        </Link>
      </div>
    </TwoFactorShell>
  );
}
