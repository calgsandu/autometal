"use client";

import { deleteProductAction } from "@/app/catalog/actions";
import { rowAction } from "@/app/components/action-toast";
import { DeleteIconSubmit } from "@/app/components/delete-icon-submit";

export function ProductDeleteButton({ productId, label }: { productId: string; label: string }) {
  return (
    <form
      action={rowAction(deleteProductAction)}
      className="grid justify-items-end gap-1"
      onSubmit={(e) => {
        if (!window.confirm(`Ștergi produsul „${label}”?`)) e.preventDefault();
      }}
    >
      <input type="hidden" name="productId" value={productId} />
      <DeleteIconSubmit />
    </form>
  );
}

