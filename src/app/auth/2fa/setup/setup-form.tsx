"use client";

import { useActionState } from "react";
import {
  confirmTwoFactorEnrollmentAction,
  regenerateTwoFactorEnrollmentAction,
} from "@/app/auth/2fa/actions";
import { initialTwoFactorFormState } from "@/app/auth/2fa/form-state";
import { AuthError, authPrimaryCls, authSecondaryCls } from "@/app/auth/auth-shell";

export function SetupForm({
  credentialId,
  manualSecret,
  expiresAt,
}: {
  credentialId: string;
  manualSecret: string;
  expiresAt: string;
}) {
  const [state, action, pending] = useActionState(
    confirmTwoFactorEnrollmentAction,
    initialTwoFactorFormState,
  );

  return (
    <div className="grid gap-5">
      <div className="rounded-lg bg-(--c-surface-2) p-4">
        <p className="text-sm font-medium text-(--c-ink)">Cheie manuală</p>
        <code className="mt-2 block break-all font-mono text-sm font-semibold tracking-[0.12em] text-(--c-ink)">
          {manualSecret}
        </code>
        <p className="mt-2 text-sm leading-relaxed text-(--c-muted)">
          Folosește cheia numai dacă nu poți scana QR-ul. Configurarea expiră la {new Date(expiresAt).toLocaleTimeString("ro-MD", { hour: "2-digit", minute: "2-digit" })}.
        </p>
      </div>

      <form action={action} className="grid gap-4">
        <input type="hidden" name="credentialId" value={credentialId} />
        <label className="grid gap-2 text-sm font-medium text-(--c-ink)">
          Codul din Authenticator
          <input
            className="code-input"
            name="code"
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength={6}
            autoComplete="one-time-code"
            required
            autoFocus
          />
        </label>
        <label className="flex items-start gap-3 text-sm text-(--c-ink-2)">
          <input className="mt-0.5 size-4" type="checkbox" name="rememberDevice" />
          <span>
            Ține minte acest dispozitiv timp de 30 de zile
            <span className="mt-0.5 block text-xs text-(--c-muted-2)">Se aplică numai după autentificarea principală.</span>
          </span>
        </label>
        {state.message ? (
          <AuthError>{state.message}</AuthError>
        ) : null}
        <button
          type="submit"
          disabled={pending}
          className={authPrimaryCls}
        >
          {pending ? "Se verifică..." : "Confirmă și continuă"}
        </button>
      </form>

      <form action={regenerateTwoFactorEnrollmentAction}>
        <button
          type="submit"
          className={`${authSecondaryCls} w-full`}
        >
          Generează un QR nou
        </button>
      </form>
    </div>
  );
}
