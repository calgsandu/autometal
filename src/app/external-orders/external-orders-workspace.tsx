"use client";

import { useState, ViewTransition } from "react";
import { Phone, Search } from "lucide-react";
import {
  ExternalOrderDialog,
  type ExternalOrderFormValue,
} from "@/app/external-orders/external-order-dialog";
import {
  OrderCancelButton,
  OrderDeleteButton,
  OrderNextStep,
} from "@/app/external-orders/order-row-actions";
import { RowMenu } from "@/app/components/row-menu";
import { CopyMessage } from "@/app/crm/_components/copy-message";
import { countOf, formatDate, formatMoney, formatNumber } from "@/app/crm/_components/format";
import {
  EmptyState,
  FilterField,
  StatusBadge,
  TableCell,
  TableHead,
  filterControlCls,
} from "@/app/crm/_components/ui";
import { orderMargin, orderTotal } from "@/lib/external-orders/status";
import { compareCalendarDays, daysUntil, formatDateInputValue } from "@/lib/operations/date-input";
import { telHref } from "@/lib/phone";
import type { ExternalOrderRow, ExternalOrdersData } from "@/lib/external-orders/queries";
import type { ExternalOrderStatus } from "@/generated/prisma/enums";

/**
 * Drumul unei piese comandate pentru un client, de la cerere până e pe tejghea.
 * `ours` = noi avem de făcut ceva; altfel așteptăm clientul sau furnizorul.
 */
const STAGES: { status: ExternalOrderStatus; title: string; todo: string; ours: boolean }[] = [
  { status: "CERERE", title: "Cereri", todo: "caută preț și fă oferta", ours: true },
  { status: "OFERTAT", title: "Ofertate", todo: "răspunde clientul", ours: false },
  { status: "CONFIRMAT", title: "Comandate", todo: "vin de la furnizor", ours: false },
  { status: "RECEPTIONAT", title: "Sosite", todo: "sună clientul și predă", ours: true },
];

export function ExternalOrdersWorkspace({
  data,
  canDelete,
}: {
  data: ExternalOrdersData;
  canDelete: boolean;
}) {
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const found = (order: ExternalOrderRow) =>
    !needle ||
    [
      `#${order.number}`,
      order.customerName,
      order.customerPhone,
      order.productName,
      order.productCode,
      order.supplierName,
      order.notes,
    ].some((field) => field?.toLowerCase().includes(needle));

  const active = data.active.filter(found);
  const archive = data.archive.filter(found);

  return (
    <section className="motion-page grid grid-cols-1 gap-4 p-4 pt-3 lg:px-6">
      {data.active.length + data.archive.length > 0 ? (
        <div className="grid sm:justify-start">
          <FilterField icon={<Search />} label="Caută comandă" active={Boolean(needle)}>
            <input
              className={`${filterControlCls} w-full cursor-text sm:w-72`}
              value={query}
              onChange={(event) => setQuery(event.currentTarget.value)}
              placeholder="#nr, client, telefon, cod, piesă…"
            />
          </FilterField>
        </div>
      ) : null}

      {data.active.length === 0 ? (
        <div className="crm-card">
          <EmptyState title="Nicio comandă pe drum" part="p41711-1w">
            Când un client vrea o piesă pe care n-o ai, scrie cererea aici. O treci prin ofertă, comandă și sosire, până i-o dai în mână.
          </EmptyState>
        </div>
      ) : (
        <div className="grid items-start gap-3 md:grid-cols-2 xl:grid-cols-4">
          {STAGES.map((stage) => {
            const orders = active.filter((order) => order.status === stage.status);
            const worth = orders.reduce((sum, order) => sum + orderTotal(order), 0);
            return (
              <section key={stage.status} aria-label={stage.title} className="min-w-0">
                <div className="crm-stage" data-ours={stage.ours && orders.length > 0 ? "" : undefined}>
                  <h2 className="font-semibold">
                    {stage.title} <span className="tabular-nums">{orders.length}</span>
                  </h2>
                  <p className="truncate text-xs">{orders.length > 0 ? stage.todo : "nimic aici"}</p>
                  {worth > 0 ? <p className="ml-auto whitespace-nowrap text-xs font-semibold tabular-nums">{formatMoney(worth)} lei</p> : null}
                </div>
                {orders.length > 0 ? (
                  <ul className="mt-2 grid gap-2">
                    {orders.map((order) => (
                      // Trecută în etapa următoare, fișa alunecă în coloana ei.
                      <ViewTransition key={order.id} name={`comanda-${order.id}`} share="muta" default="none">
                        <li className="crm-card">
                          <OrderCard order={order} suppliers={data.suppliers} canDelete={canDelete} />
                        </li>
                      </ViewTransition>
                    ))}
                  </ul>
                ) : null}
              </section>
            );
          })}
        </div>
      )}

      {archive.length > 0 ? <Archive orders={archive} canDelete={canDelete} /> : null}
      {needle && active.length + archive.length === 0 ? (
        <p className="text-sm text-(--c-muted)">Nicio comandă pentru „{query.trim()}”.</p>
      ) : null}
    </section>
  );
}

function OrderCard({
  order,
  suppliers,
  canDelete,
}: {
  order: ExternalOrderRow;
  suppliers: ExternalOrdersData["suppliers"];
  canDelete: boolean;
}) {
  const message = customerMessage(order);
  const margin = orderMargin(order);
  const age = -daysUntil(new Date(order.createdAt));
  const expired =
    order.status === "OFERTAT" && order.offerValidUntil
      ? compareCalendarDays(new Date(order.offerValidUntil), new Date()) < 0
      : false;

  return (
    <article className="p-3 text-sm">
      <div className="flex items-start gap-2">
        <div className="mr-auto min-w-0">
          <h3 className="text-pretty text-[0.9375rem] font-semibold leading-snug">
            {order.productName}
            {order.quantity > 1 ? <span className="whitespace-nowrap"> × {order.quantity}</span> : null}
          </h3>
          <p className="text-xs text-(--c-muted)">
            {order.productCode ? <span className="mr-2 text-(--c-ink)">{order.productCode}</span> : null}#{order.number},{" "}
            {age === 0 ? "cerută azi" : age === 1 ? "cerută ieri" : `cerută acum ${countOf(age, "o zi", "zile")}`}
          </p>
        </div>
        <RowMenu label={`comanda #${order.number}`}>
          <ExternalOrderDialog
            order={toFormValue(order)}
            suppliers={suppliers}
            canCreateSupplier={canDelete}
            triggerLabel="Editează"
            triggerKind="row"
          />
          <OrderCancelButton orderId={order.id} orderNumber={order.number} />
          {canDelete && !order.saleDocumentId ? (
            <OrderDeleteButton orderId={order.id} orderNumber={order.number} />
          ) : null}
        </RowMenu>
      </div>

      <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="font-medium">{order.customerName}</span>
        <PhoneLink phone={order.customerPhone} />
      </div>
      {order.notes ? <p className="mt-1 text-pretty text-xs text-(--c-muted)">{order.notes}</p> : null}
      {order.offerValidUntil && order.status === "OFERTAT" ? (
        <p className={`mt-1 text-xs ${expired ? "font-semibold text-(--c-red)" : "text-(--c-muted)"}`}>
          {expired ? "Ofertă expirată la" : "Ofertă până la"} {formatDate(new Date(order.offerValidUntil))}
        </p>
      ) : null}

      <div className="mt-2.5 flex flex-wrap items-end justify-between gap-x-3 gap-y-2 border-t border-(--c-line-2) pt-2.5">
        <div className="min-w-0 leading-tight">
          {order.salePriceLei != null ? (
            <p className="text-base font-semibold tabular-nums">{formatMoney(orderTotal(order))} lei</p>
          ) : (
            <p className="text-(--c-muted)">fără preț încă</p>
          )}
          <p className="text-xs text-(--c-muted)">
            {margin != null ? (
              <span className={margin < 0 ? "font-semibold text-(--c-red)" : ""}>
                {margin < 0 ? "pierdere" : "câștig"} {formatMoney(Math.abs(margin))}
              </span>
            ) : null}
            {margin != null && order.supplierName ? ", " : null}
            {order.supplierName ?? (margin == null ? "furnizor de stabilit" : null)}
          </p>
        </div>
        <div className="ml-auto flex flex-wrap justify-end gap-1.5">
          {message ? <CopyMessage label={message.label} phone={order.customerPhone} text={message.text} /> : null}
          <OrderNextStep orderId={order.id} status={order.status} canDeliver={canDelete} />
        </div>
      </div>
    </article>
  );
}

/** Ce s-a încheiat: livrate și anulate, pe scurt. */
function Archive({ orders, canDelete }: { orders: ExternalOrderRow[]; canDelete: boolean }) {
  return (
    <section className="overflow-hidden crm-card">
      <h2 className="px-4 pb-2 pt-3 font-semibold">
        Încheiate <span className="text-sm font-normal text-(--c-muted)">predate sau anulate</span>
      </h2>
      <table className="crm-table w-full border-collapse text-left text-sm">
        <thead className="border-y border-(--c-line-2) bg-(--c-surface-2)">
          <tr>
            <TableHead>Piesa</TableHead>
            <TableHead secondary>Client</TableHead>
            <TableHead secondary>Furnizor</TableHead>
            <TableHead align="right">Vânzare</TableHead>
            <TableHead align="right" secondary>Câștig</TableHead>
            <TableHead align="right" className="max-sm:hidden">Încheiată</TableHead>
            {canDelete ? <TableHead align="right"><span className="sr-only">Acțiuni</span></TableHead> : null}
          </tr>
        </thead>
        <tbody>
          {orders.map((order) => {
            const margin = orderMargin(order);
            const cancelled = order.status === "ANULAT";
            return (
              <tr key={order.id} className="motion-table-row border-t border-(--c-line-2) first:border-t-0 hover:bg-(--c-surface-2)">
                <TableCell>
                  <span className="font-semibold">{order.productName}</span>
                  <span className="whitespace-nowrap"> × {formatNumber(order.quantity)}</span>
                  <span className="block text-xs text-(--c-muted)">
                    #{order.number}
                    {order.productCode ? `, ${order.productCode}` : ""}
                    <span className="lg:hidden">, {order.customerName}</span>
                  </span>
                </TableCell>
                <TableCell secondary>
                  <span className="block">{order.customerName}</span>
                  <PhoneLink phone={order.customerPhone} />
                </TableCell>
                <TableCell secondary className="text-(--c-muted)">{order.supplierName}</TableCell>
                <TableCell align="right" className={`whitespace-nowrap font-semibold tabular-nums ${cancelled ? "text-(--c-muted) line-through" : ""}`}>
                  {order.salePriceLei != null ? `${formatMoney(orderTotal(order))} lei` : ""}
                </TableCell>
                <TableCell align="right" secondary className="whitespace-nowrap tabular-nums">
                  {margin != null && !cancelled ? (
                    <span className={margin < 0 ? "text-(--c-red)" : "text-(--c-green)"}>{formatMoney(margin)} lei</span>
                  ) : null}
                </TableCell>
                <TableCell align="right" className="whitespace-nowrap max-sm:hidden">
                  {cancelled ? <StatusBadge tone="gray">Anulată</StatusBadge> : <StatusBadge tone="green">Predată</StatusBadge>}
                  {order.deliveredAt ? <span className="ml-2 text-(--c-muted)">{formatDate(new Date(order.deliveredAt))}</span> : null}
                </TableCell>
                {canDelete ? (
                  <TableCell align="right">
                    {order.saleDocumentId ? null : <OrderDeleteButton orderId={order.id} orderNumber={order.number} />}
                  </TableCell>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

function PhoneLink({ phone }: { phone: string | null }) {
  if (!phone) return null;
  const href = telHref(phone);
  if (!href) return <span className="text-xs tabular-nums text-(--c-muted)">{phone}</span>;
  return (
    <a href={href} className="inline-flex items-center gap-1 text-xs font-medium tabular-nums underline-offset-4 hover:underline">
      <Phone className="size-3 text-(--c-muted)" aria-hidden="true" />
      {phone}
    </a>
  );
}

function customerMessage(order: ExternalOrderRow): { label: string; text: string } | null {
  if (order.status === "RECEPTIONAT") {
    const total = order.salePriceLei != null ? ` (${formatMoney(orderTotal(order))} lei)` : "";
    return {
      label: "Anunță clientul",
      text: `Bună ziua, ${order.customerName}!\nPiesa comandată (${order.productName} ×${order.quantity}${total}) a sosit și poate fi ridicată de la Autometal. Vă așteptăm!`,
    };
  }
  if (order.status === "OFERTAT" && order.salePriceLei != null) {
    return {
      label: "Trimite oferta",
      text: `Bună ziua, ${order.customerName}!\nOferta Autometal pentru ${order.productName} (×${order.quantity}): ${formatMoney(order.salePriceLei)} lei / buc.${order.offerValidUntil ? ` Oferta este valabilă până la ${formatDate(new Date(order.offerValidUntil))}.` : ""} Așteptăm confirmarea dvs.!`,
    };
  }
  return null;
}

function toFormValue(order: ExternalOrderRow): ExternalOrderFormValue {
  return {
    id: order.id,
    customerName: order.customerName,
    customerPhone: order.customerPhone ?? "",
    productName: order.productName,
    productCode: order.productCode ?? "",
    quantity: order.quantity,
    supplierId: order.supplierId ?? "",
    supplierPriceLei: order.supplierPriceLei?.toString() ?? "",
    salePriceLei: order.salePriceLei?.toString() ?? "",
    offerValidUntil: order.offerValidUntil
      ? formatDateInputValue(new Date(order.offerValidUntil))
      : "",
    notes: order.notes ?? "",
  };
}
