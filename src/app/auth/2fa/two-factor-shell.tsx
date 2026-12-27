import { logoutAction } from "@/app/auth/actions";
import { AuthShell } from "../auth-shell";

export function TwoFactorShell({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <AuthShell>
      <h1 className="text-balance text-3xl font-semibold leading-tight tracking-tight text-(--c-ink)">{title}</h1>
      <p className="mt-3 text-pretty leading-relaxed text-(--c-muted)">{description}</p>
      <div className="mt-7">{children}</div>
      <form action={logoutAction} className="mt-7 border-t border-(--c-line) pt-4">
        <button type="submit" className="text-sm font-semibold text-(--c-muted) underline-offset-4 hover:text-(--c-ink) hover:underline">
          Ieși și folosește alt cont
        </button>
      </form>
    </AuthShell>
  );
}
