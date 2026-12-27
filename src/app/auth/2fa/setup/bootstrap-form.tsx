"use client";

import { useActionState } from "react";
import { startInitialTwoFactorBootstrapAction } from "@/app/auth/2fa/actions";
import { initialTwoFactorFormState } from "@/app/auth/2fa/form-state";
import { AuthError, authPrimaryCls } from "@/app/auth/auth-shell";

export function BootstrapForm() {
  const [state, action, pending] = useActionState(
    startInitialTwoFactorBootstrapAction,
    initialTwoFactorFormState,
  );

  return (
    <form action={action} className="grid gap-4">
      {state.message ? (
        <AuthError>{state.message}</AuthError>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className={authPrimaryCls}
      >
        {pending ? "Se inițializează..." : "Inițializează 2FA"}
      </button>
    </form>
  );
}
