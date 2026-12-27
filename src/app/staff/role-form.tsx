"use client";

import { rowAction } from "@/app/components/action-toast";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import type { AppRole } from "@/generated/prisma/enums";
import { setUserRoleAction } from "@/app/staff/actions";
import { ALL_ROLES, ROLE_LABELS } from "@/lib/roles";

/** Rolul se alege din listă; butonul apare abia când ai ales altul. */
export function RoleForm({ userId, currentRole, name }: { userId: string; currentRole: AppRole; name: string }) {
  const [picked, setPicked] = useState<AppRole | null>(null);
  const role = picked ?? currentRole;
  return (
    <form action={rowAction(setUserRoleAction)} className="flex items-center gap-2">
      <input name="userId" type="hidden" value={userId} />
      <select
        aria-label={`Rolul pentru ${name}`}
        className="field-control h-9 rounded-md border border-(--c-line) bg-(--c-surface) px-2 text-sm outline-none"
        name="role"
        value={role}
        onChange={(event) => setPicked(event.target.value as AppRole)}
      >
        {ALL_ROLES.map((value) => <option key={value} value={value}>{ROLE_LABELS[value]}</option>)}
      </select>
      {role !== currentRole ? <ChangeButton /> : null}
    </form>
  );
}

function ChangeButton() {
  const { pending } = useFormStatus();
  return (
    <button
      className="button-primary h-9 rounded-md bg-(--c-accent) px-3 text-sm font-semibold text-white hover:bg-(--c-accent-hover) disabled:opacity-60"
      disabled={pending}
      type="submit"
    >
      {pending ? "Se schimbă…" : "Schimbă rolul"}
    </button>
  );
}
