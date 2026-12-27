"use client";

import { Package, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  createReturnAction,
  type OperationActionState,
} from "@/app/operations/actions";
import {
  DrawerCard,
  DrawerField,
  DrawerTotal,
  OperationDrawer,
  handleEnterNavigation,
  useDrawerAction,
  useOpenFromUrl,
  drawerFormClassName,
  drawerInputClassName,
  drawerSecondaryButton,
} from "@/app/components/operation-drawer";
import { useDrawerDraft } from "@/app/components/use-drawer-draft";
import { clearProductSearchCache } from "@/app/operations/product-search-combobox";
import { formatDateInputValue } from "@/lib/operations/date-input";
import type { SalePaymentMethodStatus } from "@/lib/operations/sale-payment-method";

export type ReturnableSaleLine = {
  sourceLineId: string;
  productId: string;
  isExternal?: boolean;
  label: string;
  soldQuantity?: number;
  quantity: number;
  unitPriceLei: number;
};

export type ReturnableSale = {
  id: string;
  number: number;
  dateLabel: string;
  warehouseName: string;
  partnerName: string | null;
  paymentMethod?: SalePaymentMethodStatus;
  lines: ReturnableSaleLine[];
};

const initialState: OperationActionState = { ok: false, message: "" };

export function ReturnDialog({
  sales,
  openFromUrl = true,
}: {
  sales: ReturnableSale[];
  openFromUrl?: boolean;
}) {
  const today = useMemo(() => formatDateInputValue(new Date()), []);
  const [open, setOpen] = useState(false);
  const [saleId, setSaleId] = useState("");
  const [documentDate, setDocumentDate] = useState(today);
  const [paymentMethod, setPaymentMethod] = useState("");
  const [notes, setNotes] = useState("");
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [searchTerm, setSearchTerm] = useState("");
  const [searchedSales, setSearchedSales] = useState<ReturnableSale[]>([]);
  const [searching, setSearching] = useState(false);

  function resetForm() {
    setSaleId("");
    setDocumentDate(today);
    setPaymentMethod("");
    setNotes("");
    setQuantities({});
    setSearchTerm("");
  }

  const draft = useDrawerDraft({
    kind: "return",
    lines: { saleId, documentDate, paymentMethod, notes, quantities },
    setLines: (restored) => {
      setSaleId(restored.saleId);
      setDocumentDate(restored.documentDate);
      setPaymentMethod(restored.paymentMethod ?? "");
      setNotes(restored.notes);
      setQuantities(restored.quantities);
    },
    reset: resetForm,
  });

  const { attachForm } = draft;
  const { pending, onSubmit } = useDrawerAction(createReturnAction, initialState, () => {
    clearProductSearchCache();
    setOpen(false);
    resetForm();
    draft.clear();
  });

  useOpenFromUrl(openFromUrl, (params) => {
    setOpen(true);
    const targetSaleId = params.get("vanzare");
    if (!targetSaleId) return;
    setSaleId(targetSaleId);
    setQuantities({});
    if (!sales.some((s) => s.id === targetSaleId)) {
      void fetch(`/api/sales/returnable?id=${encodeURIComponent(targetSaleId)}`)
        .then((res) => (res.ok ? (res.json() as Promise<{ sales: ReturnableSale[] }>) : null))
        .then((data) => {
          if (data?.sales?.length) {
            setSearchedSales((prev) => {
              const map = new Map(prev.map((item) => [item.id, item]));
              for (const s of data.sales) map.set(s.id, s);
              return [...map.values()];
            });
            setPaymentMethod((data.sales[0]?.paymentMethod ?? "").toLowerCase());
          }
        })
        .catch(() => {});
    } else {
      const existing = sales.find((s) => s.id === targetSaleId);
      setPaymentMethod((existing?.paymentMethod ?? "").toLowerCase());
    }
  });

  useEffect(() => {
    const q = searchTerm.trim();
    if (!q) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/sales/returnable?q=${encodeURIComponent(q)}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as { sales: ReturnableSale[] };
          setSearchedSales(data.sales);
        }
      } catch {
        // Ignorăm anularea.
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 180);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [searchTerm]);

  const combinedSales = useMemo(() => {
    const byId = new Map<string, ReturnableSale>();
    for (const s of searchedSales) byId.set(s.id, s);
    for (const s of sales) {
      if (!byId.has(s.id)) byId.set(s.id, s);
    }
    return [...byId.values()];
  }, [sales, searchedSales]);

  const visibleSales = searchTerm.trim() ? searchedSales : combinedSales;
  const sale = combinedSales.find((s) => s.id === saleId) ?? null;

  const lineKeyOf = (line: ReturnableSaleLine) => line.sourceLineId || line.productId;
  const totalLei = sale
    ? sale.lines.reduce(
        (sum, line) => sum + (Number(quantities[lineKeyOf(line)]) || 0) * line.unitPriceLei,
        0,
      )
    : 0;
  const money = (v: number) =>
    new Intl.NumberFormat("ro-MD", { maximumFractionDigits: 2 }).format(v);

  return (
    <>
      <button
        className={primaryButtonClassName}
        type="button"
        onClick={() => setOpen(true)}
      >
        Adaugă retur
      </button>
      {open ? (
        <OperationDrawer
          title="Retur marfă"
          pending={pending}
          submitLabel="Salvează returul"
          draft={draft.banner}
          onClose={() => setOpen(false)}
        >
          <form
            ref={attachForm}
            onSubmit={onSubmit}
            className={drawerFormClassName}
            onKeyDown={(event) => handleEnterNavigation(event)}
          >
            <input name="idempotencyKey" type="hidden" value={draft.token} />
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1.6fr)_10rem_11rem]">
              <Field label="Caută vânzare veche (#nr, client, cod)">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-(--c-muted)"
                    aria-hidden="true"
                  />
                  <input
                    data-enter-skip=""
                    className={`${inputClassName} pl-8`}
                    placeholder="ex. #142, Ion, 501009"
                    value={searchTerm}
                    onChange={(event) => setSearchTerm(event.currentTarget.value)}
                  />
                </div>
              </Field>
              <Field label={searching ? "Din vânzarea (se caută...)" : "Din vânzarea"}>
                <select
                  className={inputClassName}
                  name="saleDocumentId"
                  required
                  value={saleId}
                  onChange={(e) => {
                    const nextId = e.currentTarget.value;
                    setSaleId(nextId);
                    setQuantities({});
                    const picked = combinedSales.find((item) => item.id === nextId);
                    setPaymentMethod((picked?.paymentMethod ?? "").toLowerCase());
                  }}
                >
                  <option value="">Alege vânzarea ({visibleSales.length})</option>
                  {visibleSales.map((s) => (
                    <option key={s.id} value={s.id}>
                      Vânzare #{s.number}, {s.dateLabel}, {s.warehouseName}
                      {s.partnerName ? `, ${s.partnerName}` : ""}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Data">
                <input
                  className={inputClassName}
                  name="documentDate"
                  type="date"
                  value={documentDate}
                  onChange={(event) => setDocumentDate(event.currentTarget.value)}
                />
              </Field>
              <Field label="Restituire">
                <select
                  className={inputClassName}
                  name="paymentMethod"
                  value={paymentMethod}
                  onChange={(event) => setPaymentMethod(event.currentTarget.value)}
                >
                  <option value="">Ca vânzarea sursă</option>
                  <option value="cash">Numerar (din casă)</option>
                  <option value="card">Card</option>
                  <option value="credit">Scădere din datorie</option>
                  <option value="transfer">Transfer bancar</option>
                </select>
              </Field>
            </div>

            {sale ? (
              sale.lines.length === 0 ? (
                <p className="rounded-xl border border-(--c-amber-line) bg-(--c-amber-soft) px-4 py-5 text-center text-sm text-(--c-amber)">
                  Toate produsele din Vânzarea #{sale.number} au fost deja returnate integral.
                </p>
              ) : (
                <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_16rem] lg:items-start">
                  <DrawerCard
                    lines
                    icon={Package}
                    title="Ce se returnează"
                    action={
                      <button
                        className={secondaryButtonClassName}
                        type="button"
                        onClick={() =>
                          setQuantities(
                            Object.fromEntries(
                              sale.lines.map((line) => [lineKeyOf(line), String(line.quantity)]),
                            ),
                          )
                        }
                      >
                        Returnează tot ce a rămas
                      </button>
                    }
                  >
                    <div className="grid">
                      {sale.lines.map((line) => {
                        const key = lineKeyOf(line);
                        const qty = Number(quantities[key]) || 0;
                        const soldQty = line.soldQuantity ?? line.quantity;
                        const partial = soldQty > line.quantity;
                        return (
                          <div
                            key={key}
                            className="grid gap-2 border-t border-(--c-line-2) py-2.5 md:grid-cols-[minmax(0,1fr)_7.5rem_8rem] md:items-center md:py-1"
                          >
                            <input type="hidden" name="sourceLineId" value={line.sourceLineId} />
                            <input type="hidden" name="productId" value={line.productId} />
                            <div className="min-w-0">
                              <p className="font-medium text-(--c-ink)">
                                {line.label}
                                {line.isExternal ? (
                                  <span className="ml-1.5 rounded bg-(--c-accent-soft) px-1.5 py-0.5 text-xs font-semibold text-(--c-accent-strong)">
                                    extern
                                  </span>
                                ) : null}
                              </p>
                              <p className="mt-0.5 text-xs text-(--c-muted)">
                                {partial
                                  ? `rămas ${line.quantity} din ${soldQty} vândute`
                                  : `vândut ${soldQty}`}{" "}
                                × {money(line.unitPriceLei)} lei
                              </p>
                            </div>
                            <Field label="Retur (buc)">
                              <input
                                className={inputClassName}
                                inputMode="numeric"
                                min={0}
                                max={line.quantity}
                                name="quantity"
                                type="number"
                                value={quantities[key] ?? "0"}
                                onChange={(e) => {
                                  const value = e.currentTarget.value;
                                  setQuantities((current) => ({
                                    ...current,
                                    [key]: value,
                                  }));
                                }}
                              />
                            </Field>
                            <p className="text-right text-sm font-semibold tabular-nums text-(--c-ink)">
                              {money(qty * line.unitPriceLei)} lei
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </DrawerCard>
                  <DrawerTotal
                    total={money(totalLei)}
                    vat={money(Math.round((totalLei / 6) * 100) / 100)}
                  />
                </div>
              )
            ) : (
              <p className="rounded-xl border border-dashed border-(--c-line-strong) bg-(--c-surface) px-4 py-8 text-center text-sm text-(--c-muted)">
                Alege vânzarea din listă sau caută după număr sau client; apar produsele rămase de returnat.
              </p>
            )}

            <Field label="Motivul returului">
              <textarea
                className={`${inputClassName} min-h-14 resize-y py-2`}
                name="notes"
                value={notes}
                onChange={(event) => setNotes(event.currentTarget.value)}
              />
            </Field>
          </form>
        </OperationDrawer>
      ) : null}
    </>
  );
}

const Field = DrawerField;
const inputClassName = drawerInputClassName;
const primaryButtonClassName =
  "button-primary button-add inline-flex items-center gap-1.5 rounded-md bg-(--c-accent) px-3 py-2 text-sm font-semibold text-white hover:bg-(--c-accent-hover)";
const secondaryButtonClassName = drawerSecondaryButton;
