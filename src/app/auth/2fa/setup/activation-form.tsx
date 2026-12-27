"use client";

import { useActionState } from "react";
import { activateTwoFactorEnrollmentAction } from "@/app/auth/2fa/actions";
import { initialTwoFactorFormState } from "@/app/auth/2fa/form-state";
import { AuthError, authFieldCls, authPrimaryCls } from "@/app/auth/auth-shell";

export function ActivationForm() {
  const [state, action, pending] = useActionState(
    activateTwoFactorEnrollmentAction,
    initialTwoFactorFormState,
  );

  return (
    <form action={action} className="grid gap-4">
      <label className="grid gap-2 text-sm font-medium text-(--c-ink)">
        Cod unic de activare
        <input
          className={`${authFieldCls} text-center font-mono uppercase tracking-[0.14em]`}
          name="activationCode"
          inputMode="text"
          autoComplete="one-time-code"
          placeholder="XXXX-XXXX-XXXX-XXXX"
          maxLength={19}
          required
          autoFocus
        />
      </label>
      <p className="text-sm leading-relaxed text-(--c-muted)">
        Codul expiră în 15 minute și poate fi folosit o singură dată. Cere-l direct administratorului; nu îl trimite în același loc în care păstrezi parola.
      </p>
      {state.message ? (
        <AuthError>{state.message}</AuthError>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className={authPrimaryCls}
      >
        {pending ? "Se verifică..." : "Continuă la configurarea 2FA"}
      </button>
    </form>
  );
}
