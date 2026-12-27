"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Check } from "lucide-react";
import {
  markRestockDeliveredAction,
  markRestockPendingAction,
  markRestockUnavailableAction,
  type OperationActionState,
} from "@/app/operations/actions";
import { ActionFeedback } from "@/app/components/action-feedback";
import { smallButtonCls } from "@/app/crm/_components/ui";

const initialState: OperationActionState = { ok: false, message: "" };

const ACTIONS = {
  delivered: markRestockDeliveredAction,
  unavailable: markRestockUnavailableAction,
  pending: markRestockPendingAction,
} as const;

type RestockCheckboxProps = {
  productId: string;
  warehouseId: string;
  label: string;
  kind: keyof typeof ACTIONS;
};

/** Formular adevărat: la raft, pe telefon, apăsarea merge și înainte să pornească scriptul paginii. */
export function RestockCheckbox({ productId, warehouseId, label, kind }: RestockCheckboxProps) {
  const [state, formAction] = useActionState(ACTIONS[kind], initialState);

  return (
    <form action={formAction} className="grid justify-items-end gap-1">
      <input type="hidden" name="productId" value={productId} />
      <input type="hidden" name="warehouseId" value={warehouseId} />
      <SubmitButton kind={kind} label={label} />
      <ActionFeedback state={state} />
    </form>
  );
}

function SubmitButton({ label, kind }: Pick<RestockCheckboxProps, "label" | "kind">) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={`${smallButtonCls} disabled:opacity-50`}>
      {kind === "delivered" ? <Check className="text-(--c-green)" aria-hidden="true" /> : null}
      {pending ? "Se salvează…" : label}
    </button>
  );
}
