"use client";

import { useEffect, useState } from "react";
import { Download, Eye, FileText, History, Undo2 } from "lucide-react";
import Link from "next/link";
import { DrawerPortal } from "@/app/components/drawer-portal";
import { drawerBoundaryProps, sheetHeaderClassName, sheetPanelClassName } from "@/app/components/operation-drawer";
import { countOf, formatMoney, signedNumber } from "@/app/crm/_components/format";
import { BandStats, PartThumb } from "@/app/crm/_components/ui";
import {
  salePaymentMethodLabel,
  type SalePaymentMethodStatus,
} from "@/lib/operations/sale-payment-method";
import { CloseIconButton, IconLabel, rowIconButtonCls } from "@/app/components/icon-buttons";

export type DocumentDetailsLine = {
  id: string;
  code: string | null;
  description: string;
  /** Mașinile pe care se potrivește; null pe piesele aduse de la furnizor. */
  vehicle: string | null;
  photo: string | null;
  logo: string | null;
  quantity: number;
  price: number | null;
};

export type DocumentDetailsValue = {
  id: string;
  title: string;
  date: string;
  warehouse: string;
  partnerLabel: string;
  partner: string | null;
  partnerPhone: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  /** Transferurile și inventarele mișcă bucăți, nu bani. */
  movesMoney: boolean;
  totalLei: number;
  isSale: boolean;
  paymentMethod: SalePaymentMethodStatus;
  lines: DocumentDetailsLine[];
  /** Seria/numărul facturii externe (1C: „Сер. № накладной"). */
  externalNumber: string | null;
  /** Discount aplicat pe document, în procente. */
  discountPercent: number | null;
  /** ADMIN/DIRECTOR: arată exporturile PDF/XLSX + linkul spre istoric. */
  canExport: boolean;
  /** COMPANY.vatPayer: TVA-ul apare doar la plătitori. */
  showVat: boolean;
};

/** Buton „Detalii" → drawer cu tot conținutul operațiunii. */
export function DocumentDetailsButton({ details }: { details: DocumentDetailsValue }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Detalii"
        className={rowIconButtonCls}
      >
        <Eye aria-hidden="true" />
        <IconLabel>Detalii</IconLabel>
      </button>
      {open ? <DetailsPanel details={details} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function DetailsPanel({
  details,
  onClose,
}: {
  details: DocumentDetailsValue;
  onClose: () => void;
}) {
  const total = details.totalLei;
  const pieces = details.lines.reduce((sum, line) => sum + line.quantity, 0);
  const sold = details.movesMoney;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <DrawerPortal locked>
      <div
        className="motion-drawer-backdrop fixed inset-0 z-50 flex justify-end bg-black/30"
        {...drawerBoundaryProps}
      >
        <button
          className="absolute inset-0 cursor-default"
          type="button"
          aria-label="Închide"
          onClick={onClose}
        />
        <aside role="dialog" aria-modal="true" aria-label={details.title} className={sheetPanelClassName}>
          <header className={sheetHeaderClassName}>
            <div className="flex items-start justify-between gap-4">
              <h2 className="v-display text-2xl leading-tight">{details.title}</h2>
              <CloseIconButton onClick={onClose} />
            </div>
            <div className="mt-2 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
              <div>
                <p className="v-display text-[2.25rem] leading-none sm:text-[2.75rem]">
                  {sold ? `${formatMoney(total)} lei` : `${signedNumber(pieces)} buc.`}
                </p>
                <p className="mt-1 text-sm text-(--c-muted)">
                  {sold && details.showVat ? `din care TVA ${formatMoney(Math.round((total / 6) * 100) / 100)} lei, ` : ""}
                  {sold ? countOf(Math.abs(pieces), "o bucată", "bucăți") : countOf(details.lines.length, "o piesă", "piese")}
                </p>
              </div>
              <BandStats
                stats={[
                  { label: "Data", value: details.date },
                  { label: "Depozit", value: details.warehouse },
                  ...(sold ? [{ label: details.partnerLabel, value: details.partner ?? "Consumator final", hint: details.partnerPhone }] : []),
                  ...(details.isSale ? [{ label: "Metoda de plată", value: salePaymentMethodLabel(details.paymentMethod) }] : []),
                ]}
              />
            </div>
          </header>

          <div className="grid gap-4 px-5 py-4">
            <ul className="crm-card overflow-hidden">
              {details.lines.map((line) => (
                <li key={line.id} className="flex items-center gap-3 border-t border-(--c-line-2) px-4 py-2.5 text-sm first:border-t-0">
                  <PartThumb src={line.photo} logo={line.logo} />
                  <div className="min-w-0 flex-1 leading-snug">
                    <p className="text-pretty">
                      {line.code ? <span className="mr-1.5 font-semibold">{line.code}</span> : null}
                      {line.description}
                    </p>
                    {line.vehicle ? <p className="text-pretty text-xs text-(--c-muted)">{line.vehicle}</p> : null}
                  </div>
                  <div className="shrink-0 text-right leading-snug tabular-nums">
                    {sold ? (
                      <>
                        <p className="font-semibold">{line.price != null ? `${formatMoney(line.price * line.quantity)} lei` : "Fără preț"}</p>
                        {line.price != null && line.quantity !== 1 ? (
                          <p className="text-xs text-(--c-muted)">{line.quantity} × {formatMoney(line.price)}</p>
                        ) : null}
                      </>
                    ) : (
                      <p className="font-semibold">{signedNumber(line.quantity)} buc.</p>
                    )}
                  </div>
                </li>
              ))}
            </ul>

            {details.notes || details.externalNumber || details.discountPercent ? (
              <dl className="crm-card flex flex-wrap gap-x-8 gap-y-2 px-4 py-3 text-sm">
                {details.externalNumber ? <MetaItem label="Serie / nr. factură" value={details.externalNumber} /> : null}
                {details.discountPercent ? <MetaItem label="Discount" value={`${details.discountPercent}%`} /> : null}
                {details.notes ? <MetaItem label="Notițe" value={details.notes} /> : null}
              </dl>
            ) : null}

            {details.canExport ? (
              <div className="flex flex-wrap gap-2">
                {details.isSale ? (
                  <Link
                    href={`/crm/retururi?nou=1&vanzare=${details.id}`}
                    className={actionCls}
                  >
                    <Undo2 className="size-4" aria-hidden="true" /> Creează retur
                  </Link>
                ) : null}
                <a
                  href={`/api/export/document/${details.id}/pdf`}
                  className={actionCls}
                >
                  <FileText className="size-4" aria-hidden="true" /> PDF intern
                </a>
                <a
                  href={`/api/export/invoice/${details.id}`}
                  className={actionCls}
                >
                  <Download className="size-4" aria-hidden="true" /> Excel intern
                </a>
                <Link
                  href={`/crm/istoric?doc=${details.id}`}
                  className={actionCls}
                >
                  <History className="size-4" aria-hidden="true" /> Istoric modificări
                </Link>
              </div>
            ) : null}
            <p className="text-xs text-(--c-muted)">
              Scris în sistem pe {details.createdAt}
              {details.updatedAt !== details.createdAt ? `, modificat ultima dată pe ${details.updatedAt}` : ""}.
            </p>
          </div>
        </aside>
      </div>
    </DrawerPortal>
  );
}

const actionCls =
  "button-secondary inline-flex h-9 items-center gap-2 border border-(--c-line) bg-(--c-surface) px-3.5 text-sm font-semibold text-(--c-ink) hover:bg-(--c-hover)";

function MetaItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-(--c-muted)">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}
