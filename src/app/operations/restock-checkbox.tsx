"use client";

import { useActionState, useRef } from "react";
import { useFormStatus } from "react-dom";
import {
  markRestockDeliveredAction,
  markRestockPendingAction,
  markRestockUnavailableAction,
  type OperationActionState,
} from "@/app/operations/actions";
import { ActionFeedback } from "@/app/components/action-feedback";

const initialState: OperationActionState = { ok: false, message: "" };

type RestockCheckboxProps = {
  productId: string;
  warehouseId: string;
  label: string;
  kind: "delivered" | "unavailable" | "pending";
};

const ACTIONS = {
  delivered: markRestockDeliveredAction,
  unavailable: markRestockUnavailableAction,
  pending: markRestockPendingAction,
} as const;

export function RestockCheckbox({
  productId,
  warehouseId,
  label,
  kind,
}: RestockCheckboxProps) {
  const [state, formAction] = useActionState(ACTIONS[kind], initialState);
  const formRef = useRef<HTMLFormElement>(null);

  return (
    <form ref={formRef} action={formAction} className="grid justify-items-end gap-1">
      <input type="hidden" name="productId" value={productId} />
      <input type="hidden" name="warehouseId" value={warehouseId} />
      <CheckboxInput
        kind={kind}
        label={label}
        onChecked={() => {
          formRef.current?.requestSubmit();
        }}
      />
      <ActionFeedback state={state} />
    </form>
  );
}

function CheckboxInput({
  label,
  kind,
  onChecked,
}: {
  label: string;
  kind: "delivered" | "unavailable" | "pending";
  onChecked: () => void;
}) {
  const status = useFormStatus();
  const toneCls =
    kind === "unavailable"
      ? "border-(--c-red-line) bg-(--c-surface) text-(--c-red) hover:bg-(--c-red-soft)"
      : kind === "pending"
        ? "border-(--c-accent-line) bg-(--c-surface) text-(--c-accent-strong) hover:bg-(--c-accent-soft)"
        : "border-(--c-green-line) bg-(--c-surface) text-(--c-green) hover:bg-(--c-green-soft)";

  return (
    <button
      type="button"
      disabled={status.pending}
      onClick={onChecked}
      className={`button-secondary inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold transition ${toneCls} disabled:opacity-50`}
    >
      {status.pending ? "…" : label}
    </button>
  );
}
