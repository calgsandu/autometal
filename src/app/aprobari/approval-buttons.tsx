"use client";

import { Check, X, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import {
  approvePendingOperationAction,
  rejectPendingOperationAction,
} from "@/app/aprobari/actions";
import { rowAction } from "@/app/components/action-toast";

export function ApproveButton({ operationId }: { operationId: string }) {
  return (
    <form action={rowAction(approvePendingOperationAction)} className="grid justify-items-end gap-1.5">
      <input type="hidden" name="operationId" value={operationId} />
      <PendingAwareButton
        icon={Check}
        idleLabel="Aprobă și aplică"
        pendingLabel="Se aplică…"
        className="button-secondary inline-flex items-center gap-1.5 rounded-md border border-(--c-green-line) bg-(--c-surface) px-3 py-1.5 text-xs font-semibold text-(--c-green) hover:bg-(--c-green-soft) disabled:cursor-wait disabled:opacity-60"
      />
    </form>
  );
}

export function RejectButton({ operationId }: { operationId: string }) {
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="button-secondary inline-flex items-center gap-1.5 rounded-md border border-(--c-red-line) bg-(--c-surface) px-3 py-1.5 text-xs font-semibold text-(--c-red) hover:bg-(--c-red-soft)"
      >
        <X className="size-3.5" aria-hidden="true" />
        Respinge
      </button>
    );
  }

  return (
    <form action={rowAction(rejectPendingOperationAction)} className="grid w-64 gap-1.5 text-left">
      <input type="hidden" name="operationId" value={operationId} />
      <label className="grid gap-1 text-xs font-semibold text-(--c-muted)">
        Motivul respingerii
        <textarea
          name="reason"
          rows={2}
          required
          autoFocus
          placeholder="Ex.: cantitate sau client greșit"
          className="w-full rounded-md border border-(--c-line) bg-(--c-surface) px-2 py-1.5 text-xs text-(--c-ink) outline-none focus:border-(--c-accent) focus:ring-2 focus:ring-(--c-accent)/20"
        />
      </label>
      <div className="flex justify-end gap-1.5">
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="rounded-md px-2.5 py-1.5 text-xs font-semibold text-(--c-muted) hover:bg-(--c-hover)"
        >
          Renunță
        </button>
        <PendingAwareButton
          icon={X}
          idleLabel="Confirmă respingerea"
          pendingLabel="Se respinge…"
          className="inline-flex items-center gap-1.5 rounded-md bg-(--c-red) px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-(--c-red) disabled:cursor-wait disabled:opacity-60"
        />
      </div>
    </form>
  );
}

function PendingAwareButton({
  icon: Icon,
  idleLabel,
  pendingLabel,
  className,
}: {
  icon: LucideIcon;
  idleLabel: string;
  pendingLabel: string;
  className: string;
}) {
  const status = useFormStatus();
  return (
    <button type="submit" disabled={status.pending} className={className}>
      <Icon className="size-3.5" aria-hidden="true" />
      {status.pending ? pendingLabel : idleLabel}
    </button>
  );
}
