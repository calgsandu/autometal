"use client";

import { useState, type ReactNode } from "react";
import {
  ExternalOrderDialog,
  type ExternalOrderFormValue,
} from "@/app/external-orders/external-order-dialog";
import {
  OrderDeleteButton,
  OrderStatusControl,
} from "@/app/external-orders/order-row-actions";
import { CircleCheck, Phone, Search, TrendingUp, Truck } from "lucide-react";
import { CopyMessage } from "@/app/crm/_components/copy-message";
import { telHref } from "@/lib/phone";
import {
  DailyMetric,
  FilterField,
  SegmentCount,
  StatusBadge as Badge,
  filterControlCls,
  segmentCls,
  segmentedCls,
  type BadgeTone,
} from "@/app/crm/_components/ui";
import { STATUS_LABELS } from "@/lib/external-orders/status";
import { compareCalendarDays, formatDateInputValue } from "@/lib/operations/date-input";
import type {
  ExternalOrderRow,
  ExternalOrdersData,
} from "@/lib/external-orders/queries";
import type { ExternalOrderStatus } from "@/generated/prisma/enums";

type OrderFilter = "TOATE" | "CERERE" | "OFERTAT" | "CONFIRMAT" | "RECEPTIONAT";

export function ExternalOrdersWorkspace({
  data,
  canDelete,
}: {
  data: ExternalOrdersData;
  canDelete: boolean;
}) {
  const [query, setQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<OrderFilter>("TOATE");

  const delivered = data.archive.filter((order) => order.status === "LIVRAT");
  const deliveredMargin = delivered.reduce((sum, order) => sum + (orderMargin(order) ?? 0), 0);
  const arrivedCount = data.active.filter((order) => order.status === "RECEPTIONAT").length;

  const qLower = query.trim().toLowerCase();
  const matchSearch = (order: ExternalOrderRow) =>
    !qLower ||
    [
      `#${order.number}`,
      String(order.number),
      order.customerName,
      order.customerPhone,
      order.productName,
      order.productCode,
      order.supplierName,
      order.notes,
    ]
      .filter(Boolean)
      .some((f) => f!.toLowerCase().includes(qLower));

  const searchedActive = data.active.filter(matchSearch);
  const filteredActive = searchedActive.filter((order) =>
    activeFilter === "TOATE" ? true : order.status === activeFilter,
  );
  const filteredArchive = data.archive.filter(matchSearch);

  const filterTabs: { id: OrderFilter; label: string }[] = [
    { id: "TOATE", label: "Toate active" },
    { id: "CERERE", label: "Cereri" },
    { id: "OFERTAT", label: "Ofertate" },
    { id: "CONFIRMAT", label: "Confirmate" },
    { id: "RECEPTIONAT", label: "Sosite (sună clientul)" },
  ];

  return (
    <section className="motion-page grid grid-cols-1 gap-4 p-4 lg:px-6 lg:py-3">
      <div className="stat-strip grid sm:grid-cols-3">
        <DailyMetric
          icon={Truck}
          label="Comenzi active"
          value={formatNumber(data.active.length)}
          hint={arrivedCount > 0 ? `${arrivedCount} sosite de predat clientului` : undefined}
        />
        <DailyMetric icon={CircleCheck} label="Livrate" value={formatNumber(delivered.length)} />
        <DailyMetric
          icon={TrendingUp}
          label="Marjă totală (livrate)"
          value={`${formatMoney(deliveredMargin)} lei`}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <FilterField icon={<Search />} label="Caută comandă" active={Boolean(qLower)}>
          <input
            className={`${filterControlCls} w-48 sm:w-64 cursor-text`}
            value={query}
            onChange={(event) => setQuery(event.currentTarget.value)}
            placeholder="#nr, client, telefon, cod, piesă…"
          />
        </FilterField>

        <div className={segmentedCls}>
          {filterTabs.map((tab) => {
            const count =
              tab.id === "TOATE"
                ? searchedActive.length
                : searchedActive.filter((o) => o.status === tab.id).length;
            const active = activeFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveFilter(tab.id)}
                className={segmentCls(active)}
              >
                {tab.label} <SegmentCount active={active} value={count} />
              </button>
            );
          })}
        </div>
      </div>

      <OrdersTable
        title="Comenzi în lucru"
        emptyLabel={qLower || activeFilter !== "TOATE" ? "Nicio comandă activă pentru filtrul ales." : "Nu sunt comenzi active."}
        orders={filteredActive}
        suppliers={data.suppliers}
        canDelete={canDelete}
        showActions
      />

      <OrdersTable
        title="Arhivă (livrate și anulate)"
        emptyLabel={qLower ? "Nicio comandă în arhivă pentru căutarea curentă." : "Arhiva este goală."}
        orders={filteredArchive}
        suppliers={data.suppliers}
        canDelete={canDelete}
        showActions={false}
      />
    </section>
  );
}

function customerUpdateMessage(order: ExternalOrderRow): { label: string; text: string } | null {
  if (order.status === "RECEPTIONAT") {
    const total = order.salePriceLei != null ? ` (${formatMoney(order.salePriceLei * order.quantity)} lei)` : "";
    return {
      label: "Anunță că a sosit",
      text: `Bună ziua, ${order.customerName}!\nPiesa comandată (${order.productName} ×${order.quantity}${total}) a sosit și poate fi ridicată de la Autometal. Vă așteptăm!`,
    };
  }
  if (order.status === "OFERTAT" && order.salePriceLei != null) {
    return {
      label: "Trimite oferta",
      text: `Bună ziua, ${order.customerName}!\nOferta Autometal pentru ${order.productName} (×${order.quantity}): ${formatMoney(order.salePriceLei)} lei / buc.${order.offerValidUntil ? ` Oferta este valabilă până la ${formatDate(order.offerValidUntil)}.` : ""} Așteptăm confirmarea dvs.!`,
    };
  }
  return null;
}

function OrdersTable({
  title,
  emptyLabel,
  orders,
  suppliers,
  canDelete,
  showActions,
}: {
  title: string;
  emptyLabel: string;
  orders: ExternalOrderRow[];
  suppliers: ExternalOrdersData["suppliers"];
  canDelete: boolean;
  showActions: boolean;
}) {
  const actionColumns = showActions || canDelete ? 1 : 0;

  return (
    <div className="overflow-hidden crm-card">
      <div className="border-b border-(--c-line) px-4 py-2.5">
        <h2 className="text-sm font-semibold text-(--c-ink)">{title} ({orders.length})</h2>
      </div>
      <div className="overflow-x-auto">
        <table className="crm-table w-full sm:min-w-[1040px] border-collapse text-left text-sm">
          <thead className="border-b border-(--c-line) bg-(--c-surface-2)">
            <tr>
              <TableHead className="max-sm:hidden">Nr.</TableHead>
              <TableHead className="max-sm:hidden">Client</TableHead>
              <TableHead>Piesa</TableHead>
              <TableHead className="max-sm:hidden">Furnizor</TableHead>
              <TableHead className="max-sm:hidden" align="right">Cant.</TableHead>
              <TableHead className="max-sm:hidden" align="right">Cost / buc</TableHead>
              <TableHead className="max-sm:hidden" align="right">Vânzare / buc</TableHead>
              <TableHead className="max-sm:hidden" align="right">Marjă</TableHead>
              <TableHead className="max-sm:hidden">Status</TableHead>
              {actionColumns > 0 ? <TableHead align="right">Acțiuni</TableHead> : null}
            </tr>
          </thead>
          <tbody>
            {orders.length > 0 ? (
              orders.map((order) => {
                const phoneLink = telHref(order.customerPhone);
                const msg = showActions ? customerUpdateMessage(order) : null;
                const expired = order.offerValidUntil
                  ? isExpiredOffer(order.status, order.offerValidUntil)
                  : false;
                return (
                  <tr key={order.id} className="motion-table-row border-t border-(--c-line-2) align-top hover:bg-(--c-surface-2)">
                    <TableCell className="tabular-nums text-xs font-semibold max-sm:hidden">
                      #{order.number}
                      <span className="mt-0.5 block font-normal text-(--c-muted)">
                        {formatDate(order.createdAt)}
                      </span>
                    </TableCell>
                    <TableCell className="max-sm:hidden">
                      <p className="font-medium text-(--c-ink)">{order.customerName}</p>
                      {order.customerPhone ? (
                        phoneLink ? (
                          <a
                            href={phoneLink}
                            className="mt-0.5 inline-flex items-center gap-1 tabular-nums text-xs text-(--c-muted) hover:text-(--c-ink) hover:underline"
                          >
                            <Phone className="size-3" aria-hidden="true" />
                            {order.customerPhone}
                          </a>
                        ) : (
                          <p className="mt-0.5 tabular-nums text-xs text-(--c-muted)">{order.customerPhone}</p>
                        )
                      ) : null}
                      {msg ? (
                        <div className="mt-1.5">
                          <CopyMessage label={msg.label} phone={order.customerPhone} text={msg.text} />
                        </div>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <p className="font-medium text-(--c-ink)">{order.productName}</p>
                      {order.productCode ? (
                        <p className="mt-0.5 font-mono text-xs text-(--c-muted)">{order.productCode}</p>
                      ) : null}
                      {order.notes ? (
                        <p className="mt-0.5 text-xs text-(--c-muted)">{order.notes}</p>
                      ) : null}
                      {/* Pe telefon: clientul, telefonul apelabil, furnizorul, prețul și statusul sub piesă. */}
                      <div className="mt-1.5 grid gap-1 text-xs text-(--c-muted) sm:hidden">
                        <p className="font-medium text-(--c-ink-2)">
                          #{order.number} · {order.customerName} · x{formatNumber(order.quantity)}
                          {order.salePriceLei != null ? ` · ${formatMoney(order.salePriceLei)} lei` : ""}
                        </p>
                        {order.customerPhone ? (
                          phoneLink ? (
                            <a href={phoneLink} className="inline-flex items-center gap-1 font-medium text-(--c-accent-strong)">
                              <Phone className="size-3" aria-hidden="true" /> {order.customerPhone}
                            </a>
                          ) : (
                            <span>{order.customerPhone}</span>
                          )
                        ) : null}
                        {expired && order.offerValidUntil ? (
                          <span className="font-semibold text-(--c-red)">
                            Ofertă expirată la {formatDate(order.offerValidUntil)}
                          </span>
                        ) : null}
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge status={order.status} />
                          {msg ? <CopyMessage label={msg.label} phone={order.customerPhone} text={msg.text} /> : null}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="max-sm:hidden">
                      {order.supplierName ?? <span className="text-(--c-muted-2)">de stabilit</span>}
                      {order.offerValidUntil ? (
                        <p
                          className={`mt-0.5 text-xs ${
                            expired ? "font-semibold text-(--c-red)" : "text-(--c-muted)"
                          }`}
                        >
                          {expired
                            ? `Ofertă expirată la ${formatDate(order.offerValidUntil)}`
                            : `Ofertă până la ${formatDate(order.offerValidUntil)}`}
                        </p>
                      ) : null}
                    </TableCell>
                    <TableCell align="right" className="tabular-nums max-sm:hidden">{formatNumber(order.quantity)}</TableCell>
                    <TableCell align="right" className="tabular-nums max-sm:hidden">
                      {order.supplierPriceLei != null ? `${formatMoney(order.supplierPriceLei)} lei` : "—"}
                    </TableCell>
                    <TableCell align="right" className="tabular-nums font-semibold max-sm:hidden">
                      {order.salePriceLei != null ? `${formatMoney(order.salePriceLei)} lei` : "—"}
                    </TableCell>
                    <TableCell align="right" className="tabular-nums font-semibold max-sm:hidden">
                      <MarginCell order={order} />
                    </TableCell>
                    <TableCell className="max-sm:hidden">
                      <StatusBadge status={order.status} />
                      {order.deliveredAt ? (
                        <span className="mt-0.5 block text-xs text-(--c-muted)">
                          {formatDate(order.deliveredAt)}
                        </span>
                      ) : null}
                    </TableCell>
                    {actionColumns > 0 ? (
                      <TableCell align="right">
                        <div className="flex flex-wrap items-start justify-end gap-1.5">
                          {showActions ? (
                            <>
                              <OrderStatusControl
                                orderId={order.id}
                                status={order.status}
                                canDeliver={canDelete}
                              />
                              <ExternalOrderDialog
                                order={toFormValue(order)}
                                suppliers={suppliers}
                                canCreateSupplier={canDelete}
                                triggerLabel="Editează"
                                triggerKind="row"
                              />
                            </>
                          ) : null}
                          {canDelete && !order.saleDocumentId ? (
                            <OrderDeleteButton orderId={order.id} orderNumber={order.number} />
                          ) : null}
                        </div>
                      </TableCell>
                    ) : null}
                  </tr>
                );
              })
            ) : (
              <tr>
                <td className="px-3 py-10 text-center text-(--c-muted)" colSpan={actionColumns > 0 ? 10 : 9}>
                  {emptyLabel}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const STATUS_TONES: Record<ExternalOrderStatus, BadgeTone> = {
  CERERE: "gray",
  OFERTAT: "amber",
  CONFIRMAT: "blue",
  RECEPTIONAT: "purple",
  LIVRAT: "green",
  ANULAT: "red",
};

function StatusBadge({ status }: { status: ExternalOrderStatus }) {
  return <Badge tone={STATUS_TONES[status]}>{STATUS_LABELS[status]}</Badge>;
}

function MarginCell({ order }: { order: ExternalOrderRow }) {
  const margin = orderMargin(order);
  if (margin == null) return <span className="font-normal text-(--c-muted-2)">—</span>;
  return (
    <span className={margin < 0 ? "text-(--c-red)" : "text-(--c-green)"}>
      {formatMoney(margin)} lei
    </span>
  );
}

function orderMargin(order: ExternalOrderRow): number | null {
  if (order.salePriceLei == null || order.supplierPriceLei == null) return null;
  return Math.round((order.salePriceLei - order.supplierPriceLei) * order.quantity * 100) / 100;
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

function TableHead({
  align = "left",
  children,
  className = "",
}: {
  align?: "left" | "right";
  children: ReactNode;
  className?: string;
}) {
  return (
    <th
      className={`whitespace-nowrap px-4 py-2.5 text-[13px] font-semibold text-(--c-muted) ${
        align === "right" ? "text-right" : "text-left"
      } ${className}`}
    >
      {children}
    </th>
  );
}

function TableCell({
  align = "left",
  children,
  className = "",
}: {
  align?: "left" | "right";
  children: ReactNode;
  className?: string;
}) {
  return (
    <td
      className={`px-4 py-3 ${
        align === "right" ? "text-right" : "text-left"
      } ${className}`}
    >
      {children}
    </td>
  );
}

function formatDate(value: Date | string) {
  return new Intl.DateTimeFormat("ro-MD", {
    timeZone: "Europe/Chisinau",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(value));
}

function formatMoney(value: number) {
  return new Intl.NumberFormat("ro-MD", { maximumFractionDigits: 2 }).format(value);
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("ro-MD", { maximumFractionDigits: 0 }).format(value);
}

/** Oferta devine expirată abia în ziua calendaristică de DUPĂ `validUntil` (Europe/Chisinau). */
function isExpiredOffer(status: ExternalOrderStatus, validUntil: Date | string) {
  return status === "OFERTAT" && compareCalendarDays(new Date(validUntil), new Date()) < 0;
}
