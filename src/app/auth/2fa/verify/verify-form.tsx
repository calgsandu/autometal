"use client";

import { useActionState } from "react";
import { verifyTwoFactorAction } from "@/app/auth/2fa/actions";
import { initialTwoFactorFormState } from "@/app/auth/2fa/form-state";
import { AuthError, authPrimaryCls } from "@/app/auth/auth-shell";

export function VerifyForm({ credentialId }: { credentialId: string }) {
  const [state, action, pending] = useActionState(
    verifyTwoFactorAction,
    initialTwoFactorFormState,
  );

  return (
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
          <span className="mt-0.5 block text-xs text-(--c-muted-2)">Nu activa opțiunea pe un dispozitiv comun.</span>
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
        {pending ? "Se verifică..." : "Verifică și continuă"}
      </button>
    </form>
  );
}
