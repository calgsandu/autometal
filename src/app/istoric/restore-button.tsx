"use client";

import { rowAction } from "@/app/components/action-toast";
import { RotateCcw } from "lucide-react";
import { useFormStatus } from "react-dom";
import { restoreDocumentAction } from "@/app/istoric/actions";
import { smallButtonCls } from "@/app/crm/_components/ui";

/** „Restaurează" pe intrările de ștergere din jurnal — recreează documentul. */
export function RestoreButton({ auditId, title }: { auditId: string; title: string }) {
  const formAction = rowAction(restoreDocumentAction);

  return (
    <form
      action={formAction}
      className="grid justify-items-end gap-1"
      onSubmit={(e) => {
        if (!window.confirm(`Restaurezi documentul șters (${title})? Stocul va fi re-aplicat.`)) {
          e.preventDefault();
        }
      }}
    >
      <input type="hidden" name="auditId" value={auditId} />
      <SubmitButton />
    </form>
  );
}

function SubmitButton() {
  const status = useFormStatus();
  return (
    <button
      type="submit"
      disabled={status.pending}
      className={`${smallButtonCls} border-(--c-green-line)! text-(--c-green)! hover:bg-(--c-green-soft)! disabled:opacity-60`}
    >
      <RotateCcw aria-hidden="true" />
      {status.pending ? "Se restaurează…" : "Restaurează"}
    </button>
  );
}
