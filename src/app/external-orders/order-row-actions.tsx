"use client";

import { rowAction } from "@/app/components/action-toast";
import { Ban, PackageCheck, ShoppingCart, Tag, Truck, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import {
  deleteExternalOrderAction,
  setExternalOrderStatusAction,
  type ExternalOrderActionState,
} from "@/app/external-orders/actions";
import {
  DrawerField,
  DrawerFooter,
  OperationDrawer,
  drawerFormClassName,
  drawerInputClassName,
  useDrawerAction,
} from "@/app/components/operation-drawer";
import { NEXT_STATUS } from "@/lib/external-orders/status";
import type { ExternalOrderStatus } from "@/generated/prisma/enums";
import { DeleteIconSubmit } from "@/app/components/delete-icon-submit";
import { smallButtonCls, smallPrimaryCls } from "@/app/crm/_components/ui";

/** Ce apeși ca să treci comanda în etapa următoare: fapta, nu numele statusului. */
const STEP: Partial<Record<ExternalOrderStatus, { label: string; icon: LucideIcon }>> = {
  OFERTAT: { label: "Am făcut oferta", icon: Tag },
  CONFIRMAT: { label: "Am comandat-o", icon: ShoppingCart },
  RECEPTIONAT: { label: "A sosit", icon: PackageCheck },
};

const initialState: ExternalOrderActionState = { ok: false, message: "" };

/** Butonul de avans în flux. Anularea stă în meniul comenzii, să nu fie apăsată din greșeală. */
export function OrderNextStep({
  orderId,
  status,
  canDeliver = true,
}: {
  orderId: string;
  status: ExternalOrderStatus;
  canDeliver?: boolean;
}) {
  const next = NEXT_STATUS[status].find((one) => one !== "ANULAT");
  if (!next) return null;
  if (next === "LIVRAT") {
    return canDeliver ? (
      <DeliverControl orderId={orderId} />
    ) : (
      <span className="text-xs font-semibold text-(--c-muted)">o predă directorul</span>
    );
  }

  return (
    <form action={rowAction(setExternalOrderStatusAction)}>
      <input name="orderId" type="hidden" value={orderId} />
      <input name="status" type="hidden" value={next} />
      <StepButton status={next} />
    </form>
  );
}

/** Rând din meniul comenzii: anulează, cu întrebare. */
export function OrderCancelButton({ orderId, orderNumber }: { orderId: string; orderNumber: number }) {
  return (
    <form
      action={rowAction(setExternalOrderStatusAction)}
      onSubmit={(event) => {
        if (!window.confirm(`Anulezi comanda #${orderNumber}? Rămâne la încheiate, ca anulată.`)) event.preventDefault();
      }}
    >
      <input name="orderId" type="hidden" value={orderId} />
      <input name="status" type="hidden" value="ANULAT" />
      <button type="submit" className="text-(--c-red)">
        <Ban className="size-4" aria-hidden="true" />
        Anulează comanda
      </button>
    </form>
  );
}

/**
 * Livrarea unei comenzi externe: scrie vânzarea, deci întreabă cum s-a plătit.
 * Fără metodă, vânzarea ar cădea în „Nespecificat" la închiderea de zi și n-ar
 * intra în datoria clientului.
 */
function DeliverControl({ orderId }: { orderId: string }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const { pending, onSubmit } = useDrawerAction(
    setExternalOrderStatusAction,
    initialState,
    () => {
      setOpen(false);
      setMounted(false);
    },
  );

  if (open && !mounted) setMounted(true);

  return (
    <>
      <button
        className={smallPrimaryCls}
        type="button"
        onClick={() => setOpen(true)}
      >
        <Truck aria-hidden="true" />
        Livrează
      </button>
      {mounted ? (
        <OperationDrawer
          open={open}
          title="Livrează comanda"
          modal="sm"
          onClose={() => setOpen(false)}
        >
          <form className={drawerFormClassName} onSubmit={onSubmit}>
            <input name="orderId" type="hidden" value={orderId} />
            <input name="status" type="hidden" value="LIVRAT" />
            <DrawerField
              label="Cum s-a plătit"
              hint="Livrarea creează vânzarea, care intră în închiderea de zi și în raportul de TVA."
            >
              <select className={drawerInputClassName} defaultValue="" name="paymentMethod" required>
                <option value="" disabled>Alege metoda de plată</option>
                <option value="cash">Cash</option>
                <option value="card">Card</option>
                <option value="credit">Pe datorie</option>
                <option value="transfer">Transfer bancar</option>
              </select>
            </DrawerField>
            <DrawerFooter
              pending={pending}
              submitLabel="Livrează"
              onCancel={() => setOpen(false)}
            />
          </form>
        </OperationDrawer>
      ) : null}
    </>
  );
}

function StepButton({ status }: { status: ExternalOrderStatus }) {
  const pending = useFormStatus().pending;
  const step = STEP[status];
  if (!step) return null;
  const Icon = step.icon;
  return (
    <button className={`${smallButtonCls} disabled:cursor-not-allowed disabled:opacity-60`} disabled={pending} type="submit">
      <Icon aria-hidden="true" />
      {pending ? "Se mută..." : step.label}
    </button>
  );
}

export function OrderDeleteButton({
  orderId,
  orderNumber,
}: {
  orderId: string;
  orderNumber: number;
}) {
  return (
    <form
      action={rowAction(deleteExternalOrderAction)}
      className="grid justify-items-end gap-1"
      onSubmit={(event) => {
        if (!window.confirm(`Ștergi comanda externă #${orderNumber}?`)) {
          event.preventDefault();
        }
      }}
    >
      <input name="orderId" type="hidden" value={orderId} />
      <DeleteIconSubmit />
    </form>
  );
}

