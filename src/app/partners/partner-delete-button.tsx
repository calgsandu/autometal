"use client";

import { deletePartnerAction } from "@/app/partners/actions";
import { rowAction } from "@/app/components/action-toast";
import { DeleteIconSubmit } from "@/app/components/delete-icon-submit";

export function PartnerDeleteButton({
  partnerId,
  partnerName,
}: {
  partnerId: string;
  partnerName: string;
}) {
  return (
    <form
      action={rowAction(deletePartnerAction)}
      className="grid justify-items-end gap-1"
      onSubmit={(event) => {
        if (!window.confirm(`Ștergi partenerul "${partnerName}"?`)) {
          event.preventDefault();
        }
      }}
    >
      <input name="partnerId" type="hidden" value={partnerId} />
      <DeleteIconSubmit />
    </form>
  );
}

