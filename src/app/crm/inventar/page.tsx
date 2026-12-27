import { Suspense } from "react";
import { CalendarDays, Check, ChevronDown, Download, FileText } from "lucide-react";
import { InventoryDialog, type InventoryPrefillItem } from "@/app/operations/inventory-dialog";
import { vehicleLabels } from "@/lib/catalog/vehicle-label";
import { DocumentDetailsButton } from "@/app/operations/document-details";
import { DocumentRowActions } from "@/app/operations/document-row-actions";
import { daysUntil } from "@/lib/operations/date-input";
import { getInventoryData, type InventoryData } from "@/lib/operations/queries";
import { getPhotoOf } from "@/lib/vitrina/photos";
import { crmInventoryHref } from "@/lib/crm/urls";
import { canWriteCatalog } from "@/lib/roles";
import { CrmHeader } from "../_components/section-header";
import { requireCrmSection } from "../_components/guard";
import {
  BandFigure,
  BandParts,
  BandStats,
  EmptyState,
  FilterField,
  FilterReset,
  FilterSubmit,
  FilterTabs,
  Pagination,
  TableCell,
  TableHead,
  WorkspaceSkeleton,
  filterControlCls,
  smallButtonCls,
} from "../_components/ui";
import { PartCell } from "../_components/part-cell";
import { toDocLines, toDocumentDetails } from "../_components/documents-table";
import { countOf, formatDate, formatMoney, formatNumber, signedNumber } from "../_components/format";
import { MobileFilters } from "../_components/mobile-filters";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function InventoryPage({
  searchParams,
}: {
  searchParams: Promise<{ wh?: string; from?: string; to?: string; ipage?: string }>;
}) {
  const appUser = await requireCrmSection("inventar");
  const params = await searchParams;
  const canModify = canWriteCatalog(appUser.role);
  const dataPromise = getInventoryData(params);
  const key = [params.wh, params.from, params.to, params.ipage].join(":");

  return (
    <>
      <CrmHeader
        section="inventar"
        role={appUser.role}
        shelves
        hero={
          <Suspense key={key} fallback={<div aria-hidden="true" className="skeleton-pulse mt-4 h-28 rounded-[0.375rem] bg-(--c-surface)" />}>
            <CountBand dataPromise={dataPromise} />
          </Suspense>
        }
      >
        {canModify ? (
          <Suspense key={key} fallback={null}>
            <CountButtons dataPromise={dataPromise} />
          </Suspense>
        ) : null}
      </CrmHeader>
      <Suspense key={key} fallback={<WorkspaceSkeleton filters={3} rows={6} />}>
        <InventoryWorkspace dataPromise={dataPromise} canModify={canModify} />
      </Suspense>
    </>
  );
}

/** Pozițiile cu stoc în sistem, câte s-au numărat deja și câte au rămas. */
function progressOf(data: InventoryData) {
  const onStock = data.stocks.filter((row) => row.quantity > 0);
  return { total: onStock.length, remaining: onStock.filter((row) => !data.counted[row.productId]) };
}

/** Cât din depozit s-a numărat: numărătoarea se face pe rafturi, pe parcursul mai multor zile. */
async function CountBand({ dataPromise }: { dataPromise: Promise<InventoryData> }) {
  const data = await dataPromise;
  const { total, remaining } = progressOf(data);
  const done = total - remaining.length;
  const last = data.operations[0];
  const since = data.filters.from ? `de la ${formatDate(new Date(`${data.filters.from}T12:00:00`))}` : "în ultimele 30 de zile";

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <BandFigure
          label={data.selected ? `Numărate în ${data.selected.name} ${since}` : "Niciun depozit"}
          value={formatNumber(done)}
          note={total > 0 ? `din ${countOf(total, "o poziție", "poziții")} cu stoc` : "nu e nimic pe stoc aici"}
        />
        <BandStats
          stats={[
            { label: "Bucăți în sistem", value: formatNumber(data.stocks.reduce((sum, row) => sum + row.quantity, 0)) },
            {
              label: "Ultimul inventar",
              value: last && data.page === 1 ? formatDate(last.documentDate) : last ? "în listă" : "niciunul",
              hint: last && data.page === 1 ? ago(last.documentDate) : null,
            },
          ]}
        />
      </div>
      <BandParts
        label="Cât s-a numărat"
        parts={[
          { label: "Numărate", value: formatNumber(done), amount: done, tone: "green" },
          { label: "Rămase de numărat", value: formatNumber(remaining.length), amount: remaining.length, tone: "gray" },
        ]}
      />
    </div>
  );
}

function ago(date: Date) {
  const days = -daysUntil(date);
  return days <= 0 ? "azi" : days === 1 ? "ieri" : `acum ${countOf(days, "o zi", "zile")}`;
}

/** Câte rânduri pleacă deodată în „Numără rămasele" — un raft, nu tot depozitul. */
const REMAINING_BATCH = 100;

/** „Numără rămasele" deschide inventarul cu piesele nenumărate gata puse pe rânduri. */
async function CountButtons({ dataPromise }: { dataPromise: Promise<InventoryData> }) {
  const data = await dataPromise;
  const warehouses = data.warehouses.map((warehouse) => ({ id: warehouse.id, name: warehouse.name }));
  const { remaining } = progressOf(data);
  const prefill: InventoryPrefillItem[] = remaining.slice(0, REMAINING_BATCH).map((row) => ({
    productId: row.productId,
    label: [row.product.externalCode ?? "fără cod", vehicleLabels(row.product), row.product.description].filter(Boolean).join(" · "),
    stockHere: row.quantity,
  }));

  return (
    <>
      {prefill.length > 0 ? (
        <InventoryDialog
          warehouses={warehouses}
          defaultWarehouseId={data.selected?.id}
          prefill={prefill}
          triggerLabel={`Numără rămasele (${prefill.length}${remaining.length > prefill.length ? ` din ${remaining.length}` : ""})`}
        />
      ) : null}
      <InventoryDialog openFromUrl warehouses={warehouses} defaultWarehouseId={data.selected?.id} />
    </>
  );
}

async function InventoryWorkspace({ dataPromise, canModify }: { dataPromise: Promise<InventoryData>; canModify: boolean }) {
  const data = await dataPromise;

  return (
    <section className="motion-page grid grid-cols-1 gap-3 p-4 pt-3 lg:px-6">
      <FilterTabs
        label="Depozitul numărat"
        tabs={data.warehouses.map((warehouse) => ({
          key: warehouse.id,
          label: warehouse.name,
          count: data.positions[warehouse.id] ?? 0,
          active: warehouse.id === data.selected?.id,
          href: crmInventoryHref({ wh: warehouse.id, from: data.filters.from, to: data.filters.to }),
        }))}
      />
      <PastInventories data={data} canModify={canModify} />
      <StockInSystem data={data} />
    </section>
  );
}

/** Diferența unui inventar pe o axă comună: la stânga ce a lipsit, la dreapta ce s-a găsit în plus. */
function DifferenceBar({ plus, minus, max }: { plus: number; minus: number; max: number }) {
  // 65%: rămâne loc și pentru cifra de la capătul barei celei mai lungi.
  const width = (value: number) => ({ width: `${(value / max) * 65}%` });
  return (
    <div className="grid w-72 grid-cols-2 items-center text-sm font-semibold tabular-nums max-lg:w-full">
      <span className="flex h-5 items-center justify-end gap-1.5 border-r border-(--c-line-strong) text-(--c-red)">
        {minus > 0 ? (
          <>
            −{minus}
            <span className="h-2 min-w-0.5 rounded-l-[4px] bg-(--c-red)" style={width(minus)} />
          </>
        ) : null}
      </span>
      <span className="flex h-5 items-center gap-1.5 text-(--c-green)">
        {plus > 0 ? (
          <>
            <span className="h-2 min-w-0.5 rounded-r-[4px] bg-(--c-green)" style={width(plus)} />+{plus}
          </>
        ) : null}
      </span>
    </div>
  );
}

/** Inventarele trecute ale depozitului selectat: filtre, detalii, export, editare, ștergere. */
async function PastInventories({ data, canModify }: { data: InventoryData; canModify: boolean }) {
  const photoOf = await getPhotoOf();
  const { filters, page, pageCount, total, pageSize, selected } = data;
  const warehouseOptions = data.warehouses.map((warehouse) => ({ id: warehouse.id, name: warehouse.name }));
  const filtered = Boolean(filters.from || filters.to);
  const exportQuery = new URLSearchParams({
    wh: selected?.id ?? "",
    ...(filters.from ? { from: filters.from } : {}),
    ...(filters.to ? { to: filters.to } : {}),
  }).toString();
  const rows = data.operations.map((operation) => ({
    operation,
    plus: operation.lines.reduce((sum, line) => sum + Math.max(line.quantity, 0), 0),
    minus: -operation.lines.reduce((sum, line) => sum + Math.min(line.quantity, 0), 0),
  }));
  const max = Math.max(1, ...rows.flatMap(({ plus, minus }) => [plus, minus]));

  return (
    <div className="grid gap-3">
      <div className="overflow-hidden crm-card">
        <form action="/crm/inventar" method="get" className="flex flex-wrap items-center gap-2 border-b border-(--c-line) px-4 py-2.5">
          <h2 className="mr-2 text-base font-semibold">Inventare făcute</h2>
          <input type="hidden" name="wh" value={selected?.id ?? ""} />
          <MobileFilters active={[filters.from, filters.to].filter(Boolean).length}>
            <FilterField icon={<CalendarDays />} label="De la" active={Boolean(filters.from)}>
              <input className={filterControlCls} type="date" name="from" defaultValue={filters.from} />
            </FilterField>
            <span className="text-sm text-(--c-muted)">până la</span>
            <FilterField icon={<CalendarDays />} label="Până la" active={Boolean(filters.to)}>
              <input className={filterControlCls} type="date" name="to" defaultValue={filters.to} />
            </FilterField>
            <FilterSubmit />
            {filtered ? <FilterReset href={crmInventoryHref({ wh: selected?.id })} /> : null}
          </MobileFilters>
          {canModify && selected && total > 0 ? (
            <div className="ml-auto flex gap-1.5">
              <a href={`/api/export/inventory?${exportQuery}`} className={smallButtonCls}>
                <Download aria-hidden="true" /> Toate, Excel
              </a>
              <a href={`/api/export/inventory?${exportQuery}&format=pdf`} className={smallButtonCls}>
                <FileText aria-hidden="true" /> Toate, PDF
              </a>
            </div>
          ) : null}
        </form>
        {rows.length === 0 ? (
          filtered ? (
            <EmptyState title="Niciun inventar în perioada aleasă" />
          ) : (
            <EmptyState title={`Încă niciun inventar în ${selected?.name ?? "depozit"}`} part="p14971-1">
              Iei un raft și scrii câte bucăți sunt cu adevărat din fiecare piesă. Stocul se corectează singur, iar aici rămâne ce a lipsit și ce s-a găsit în plus.
            </EmptyState>
          )
        ) : (
          <table className="crm-table crm-table-cards w-full border-collapse text-left text-sm">
            <thead className="border-b border-(--c-line) bg-(--c-surface-2) max-lg:hidden">
              <tr>
                <TableHead className="lg:min-w-44">Document</TableHead>
                <TableHead align="center">Lipsă și plus</TableHead>
                <TableHead align="right" className="lg:min-w-24">Diferență</TableHead>
                <TableHead className="lg:w-full">Notițe</TableHead>
                <TableHead align="right"><span className="sr-only">Acțiuni</span></TableHead>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ operation, plus, minus }) => (
                <tr key={operation.id} className="motion-table-row border-t border-(--c-line-2) hover:bg-(--c-surface-2)">
                  <TableCell className="cell-doc">
                    <span className="block whitespace-nowrap font-semibold">Inventar #{operation.number}</span>
                    <span className="block whitespace-nowrap text-xs text-(--c-muted)">
                      {formatDate(operation.documentDate)}, {countOf(operation.lines.length, "o poziție", "poziții")}
                    </span>
                  </TableCell>
                  <TableCell className="cell-body"><DifferenceBar plus={plus} minus={minus} max={max} /></TableCell>
                  <TableCell align="right" className="cell-sum font-semibold tabular-nums">{signedNumber(plus - minus)}</TableCell>
                  <TableCell className="cell-pay text-(--c-muted)">{operation.notes?.replace(/^Inventar:?\s*/, "")}</TableCell>
                  <TableCell align="right" className="cell-acts">
                    <div className="flex items-center justify-end gap-1.5">
                      <DocumentDetailsButton details={toDocumentDetails(operation, canModify, photoOf)} />
                      {canModify ? (
                        <>
                          <a href={`/api/export/inventory/${operation.id}`} className={`${smallButtonCls} max-sm:hidden!`}>
                            <Download aria-hidden="true" /> Excel
                          </a>
                          <a href={`/api/export/inventory/${operation.id}?format=pdf`} className={`${smallButtonCls} max-sm:hidden!`}>
                            <FileText aria-hidden="true" /> PDF
                          </a>
                          <DocumentRowActions
                            id={operation.id}
                            title={`Inventar #${operation.number}`}
                            documentDate={operation.documentDate.toISOString().slice(0, 10)}
                            documentType={operation.type}
                            notes={operation.notes ?? ""}
                            partnerId={operation.partner?.id ?? ""}
                            partnerName={operation.partner?.name ?? ""}
                            warehouses={warehouseOptions}
                            warehouseId={operation.warehouseId}
                            lines={toDocLines(operation)}
                          />
                        </>
                      ) : null}
                    </div>
                  </TableCell>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {total > 0 ? (
        <Pagination
          page={page}
          pageCount={pageCount}
          hrefFor={(target) => crmInventoryHref({ wh: selected?.id, ...filters, ipage: target })}
          summary={`${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} din ${countOf(total, "un inventar", "inventare")}`}
        />
      ) : null}
    </div>
  );
}

/** Ce spune sistemul că e pe rafturi, cu numărătoarea fiecărei piese. Strâns: poate avea sute de rânduri. */
async function StockInSystem({ data }: { data: InventoryData }) {
  if (data.stocks.length === 0) return null;
  const photoOf = await getPhotoOf();
  return (
    <details className="group overflow-hidden crm-card">
      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
        <h2 className="text-base font-semibold">Ce e în sistem în {data.selected?.name}</h2>
        <span className="text-sm text-(--c-muted)">{countOf(data.stocks.length, "o poziție", "poziții")}</span>
        <ChevronDown className="ml-auto size-5 shrink-0 text-(--c-muted-2) group-open:rotate-180" aria-hidden="true" />
      </summary>
      <ul className="crm-parts text-sm">
        {data.stocks.map((row) => {
          const counted = data.counted[row.productId];
          return (
            <li key={row.id}>
              <PartCell
                product={row.product}
                photoOf={photoOf}
                note={
                  counted ? (
                    <span className="whitespace-nowrap font-medium text-(--c-green)">
                      <Check className="inline size-3.5 align-[-0.15em]" aria-hidden="true" /> numărat {counted.date.split("-").reverse().join(".")}
                    </span>
                  ) : null
                }
              />
              <p className="shrink-0 whitespace-nowrap text-right leading-tight">
                <span className={`block font-semibold tabular-nums ${row.quantity < 0 ? "text-(--c-red)" : ""}`}>{formatNumber(row.quantity)} buc.</span>
                {row.product.salePriceLei != null ? (
                  <span className="text-xs tabular-nums text-(--c-muted)">{formatMoney(row.product.salePriceLei)} lei</span>
                ) : null}
              </p>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
