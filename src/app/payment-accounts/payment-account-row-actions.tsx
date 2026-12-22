"use client";

import { Copy, FileCode2, FileText, Pencil, RefreshCw, RotateCcw, Send } from "lucide-react";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { ActionFeedback } from "@/app/components/action-feedback";
import { useActionToast } from "@/app/components/action-toast";
import { RowMenu } from "@/app/components/row-menu";
import {
  cancelPaymentAccountAction,
  duplicatePaymentAccountAction,
  fulfillPaymentAccountAction,
  markPaymentAccountPaidAction,
  resyncPaymentAccountBuyerAction,
  submitPaymentAccountToEFacturaAction,
  unmarkPaymentAccountPaidAction,
  updatePaymentAccountAction,
  type PaymentAccountActionState,
} from "@/app/payment-accounts/actions";
import {
  DrawerField,
  DrawerFooter,
  OperationDrawer,
  drawerFormClassName,
  drawerInputClassName,
  useDrawerAction,
} from "@/app/components/operation-drawer";
import type { EFacturaSubmissionStatus } from "@/generated/prisma/enums";

const initialState: PaymentAccountActionState = { ok: false, message: "" };
type Action = (
  state: PaymentAccountActionState,
  formData: FormData,
) => Promise<PaymentAccountActionState>;

export function PaymentAccountRowActions({
  id,
  number,
  paid,
  fulfilled,
  cancelled,
  canSubmitEFactura,
  eFacturaStatus,
  eFacturaMessage,
  eFacturaResponseCode,
  dueDate,
  notes,
}: {
  id: string;
  number: number;
  paid: boolean;
  fulfilled: boolean;
  cancelled: boolean;
  canSubmitEFactura: boolean;
  eFacturaStatus: EFacturaSubmissionStatus;
  eFacturaMessage: string | null;
  eFacturaResponseCode: number | null;
  dueDate: string;
  notes: string;
}) {
  return (
    <div className="flex max-w-md flex-wrap items-center justify-end gap-1.5">
      <a
        className="button-secondary inline-flex items-center gap-1.5 rounded-md border border-(--c-line) bg-(--c-surface) px-3 py-1.5 text-xs font-semibold text-(--c-ink) hover:bg-(--c-hover)"
        href={`/api/export/payment-account/${id}/pdf`}
      >
        <FileText className="size-3.5" aria-hidden="true" /> PDF
      </a>

      {canSubmitEFactura && !cancelled && !paid ? (
        <ActionForm
          action={markPaymentAccountPaidAction}
          confirmText={`Marchezi contul de plată #${number} ca achitat prin bancă?`}
          id={id}
          label="Marchează achitat"
        />
      ) : null}

      {!cancelled && !fulfilled ? (
        <ActionForm
          action={fulfillPaymentAccountAction}
          confirmText={`Predai marfa pentru contul #${number}? Stocul va fi scăzut și se va crea vânzarea.`}
          id={id}
          label="Predă marfa"
          primary
        />
      ) : null}

      {canSubmitEFactura &&
      fulfilled &&
      !cancelled &&
      eFacturaStatus !== "SUBMITTED" &&
      eFacturaStatus !== "PROCESSED" ? (
        <ActionForm
          action={submitPaymentAccountToEFacturaAction}
          confirmText={`Trimiți contul #${number} nesemnat către SIA e-Factura? După transmitere trebuie semnat în portal.`}
          icon={<Send className="size-3.5" aria-hidden="true" />}
          id={id}
          label={eFacturaStatus === "ERROR" ? "Reîncearcă e-Factura" : "Trimite în e-Factura"}
        />
      ) : null}

      <RowMenu label={`Cont de plată #${number}`}>
        {fulfilled && !cancelled ? (
          <a
            className="text-(--c-ink)"
            href={`/api/export/payment-account/${id}/efactura-xml`}
          >
            <FileCode2 className="size-4 text-(--c-muted-2)" aria-hidden="true" /> XML fiscal
          </a>
        ) : null}

        {!cancelled && !fulfilled ? (
          <CorrectionForm dueDate={dueDate} id={id} notes={notes} number={number} />
        ) : null}

        {canSubmitEFactura && !cancelled && fulfilled && eFacturaStatus !== "PROCESSED" ? (
          <ActionForm
            action={resyncPaymentAccountBuyerAction}
            confirmText={`Resincronizezi datele fiscale ale clientului (IDNO, IBAN, adresă) din fișa clientului pe contul #${number} și deblochezi transmiterea e-Factura?`}
            icon={<RefreshCw className="size-4 text-(--c-muted-2)" aria-hidden="true" />}
            id={id}
            label="Resincronizează date fiscale"
          />
        ) : null}

        {canSubmitEFactura && !cancelled && paid ? (
          <ActionForm
            action={unmarkPaymentAccountPaidAction}
            confirmText={`Anulezi marcarea achitării pentru contul #${number}? Încasarea asociată se va șterge din soldul clientului.`}
            icon={<RotateCcw className="size-4 text-(--c-muted-2)" aria-hidden="true" />}
            id={id}
            label="Anulează achitarea"
          />
        ) : null}

        <ActionForm
          action={duplicatePaymentAccountAction}
          confirmText={`Emiți un cont de plată nou cu aceleași produse și client ca #${number}?`}
          icon={<Copy className="size-4 text-(--c-muted-2)" aria-hidden="true" />}
          id={id}
          label="Duplică proforma"
        />

        {canSubmitEFactura && !cancelled && !fulfilled ? (
          <ActionForm
            action={cancelPaymentAccountAction}
            confirmText={
              paid
                ? `Contul #${number} este achitat. Anularea înregistrează și rambursarea banilor către client. Continui?`
                : `Anulezi contul de plată #${number}?`
            }
            danger
            extraFields={paid ? { refund: "1" } : undefined}
            id={id}
            label={paid ? "Anulează și rambursează" : "Anulează"}
          />
        ) : null}
      </RowMenu>

      {fulfilled && eFacturaStatus !== "NOT_SENT" ? (
        <span
          className={`basis-full pt-1 text-right text-[11px] ${
            eFacturaStatus === "ERROR" ? "text-(--c-red)" : "text-(--c-green)"
          }`}
          title={[
            eFacturaMessage,
            eFacturaResponseCode != null ? `Statut SIA: ${eFacturaResponseCode}` : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        >
          {eFacturaStatus === "PROCESSED"
            ? "Procesat de SIA — semnează în portal"
            : eFacturaStatus === "SUBMITTED"
              ? "Acceptat spre executare de SIA"
              : `Eroare e-Factura${eFacturaMessage ? `: ${eFacturaMessage}` : ""}`}
        </span>
      ) : null}
    </div>
  );
}

function ActionForm({
  action,
  id,
  label,
  confirmText,
  primary = false,
  danger = false,
  icon,
  extraFields,
}: {
  action: Action;
  id: string;
  label: string;
  confirmText?: string;
  primary?: boolean;
  danger?: boolean;
  icon?: React.ReactNode;
  extraFields?: Record<string, string>;
}) {
  const [state, formAction] = useActionState(action, initialState);
  useActionToast(state);

  return (
    <form
      action={formAction}
      className="grid justify-items-end gap-1"
      onSubmit={(event) => {
        if (confirmText && !window.confirm(confirmText)) event.preventDefault();
      }}
    >
      <input name="paymentAccountId" type="hidden" value={id} />
      {Object.entries(extraFields ?? {}).map(([name, value]) => (
        <input key={name} name={name} type="hidden" value={value} />
      ))}
      <ActionButton danger={danger} icon={icon} label={label} primary={primary} />
      <ActionFeedback state={state} />
    </form>
  );
}

function ActionButton({
  label,
  primary,
  danger,
  icon,
}: {
  label: string;
  primary: boolean;
  danger: boolean;
  icon?: React.ReactNode;
}) {
  const status = useFormStatus();
  const colors = primary
    ? "border-(--c-accent) bg-(--c-accent) text-white"
    : danger
      ? "border-(--c-red-line) bg-(--c-surface) text-(--c-red)"
      : "border-(--c-line) bg-(--c-surface) text-(--c-ink)";
  return (
    <button
      className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold disabled:opacity-60 ${colors}`}
      disabled={status.pending}
      type="submit"
    >
      {status.pending ? "Se procesează..." : <>{icon}{label}</>}
    </button>
  );
}

function CorrectionForm({
  id,
  number,
  dueDate,
  notes,
}: {
  id: string;
  number: number;
  dueDate: string;
  notes: string;
}) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const { pending, onSubmit } = useDrawerAction(
    updatePaymentAccountAction,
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
        className="button-secondary inline-flex items-center gap-1.5 rounded-md border border-(--c-line) bg-(--c-surface) px-3 py-1.5 text-xs font-semibold text-(--c-ink)"
        type="button"
        onClick={() => setOpen(true)}
      >
        <Pencil className="size-3.5" aria-hidden="true" />
        Corectează
      </button>
      {mounted ? (
        <OperationDrawer
          open={open}
          title={`Corectează contul #${number}`}
          modal="sm"
          onClose={() => setOpen(false)}
        >
          <form className={drawerFormClassName} onSubmit={onSubmit}>
            <input name="paymentAccountId" type="hidden" value={id} />
            <DrawerField
              label="Datele clientului"
              hint="Se iau din nou din fișa partenerului la salvare. Corectează întâi acolo IDNO-ul sau adresa."
            >
              <p className="text-sm text-(--c-muted)">
                Numele, IDNO-ul, adresa, TVA-ul și datele bancare se resincronizează.
              </p>
            </DrawerField>
            <DrawerField label="Scadența">
              <input
                className={drawerInputClassName}
                defaultValue={dueDate}
                name="dueDate"
                type="date"
              />
            </DrawerField>
            <DrawerField label="Observații">
              <textarea
                className={`${drawerInputClassName} min-h-16 resize-y py-2`}
                defaultValue={notes}
                name="notes"
              />
            </DrawerField>
            <DrawerFooter
              pending={pending}
              submitLabel="Salvează corectura"
              onCancel={() => setOpen(false)}
            />
          </form>
        </OperationDrawer>
      ) : null}
    </>
  );
}
