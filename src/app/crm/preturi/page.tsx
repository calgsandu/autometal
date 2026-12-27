import { ArrowRight, Search } from "lucide-react";
import { Suspense } from "react";
import { percentMove, unitProfit } from "@/lib/reports/price-moves";
import { getPriceHistoryData, type PriceHistoryData } from "@/lib/reports/prices";
import { getPhotoOf } from "@/lib/vitrina/photos";
import { CrmHeader } from "../_components/section-header";
import { requireCrmSection } from "../_components/guard";
import { PartCell } from "../_components/part-cell";
import {
  BandFigure,
  BandParts,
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
} from "../_components/ui";
import { countOf, dateTimeFormat, formatMoney, formatNumber, signedNumber } from "../_components/format";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function PriceHistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; profit?: string }>;
}) {
  const appUser = await requireCrmSection("preturi");
  const params = await searchParams;
  const dataPromise = getPriceHistoryData(params);

  return (
    <>
      <CrmHeader
        section="preturi"
        role={appUser.role}
        hero={
          <Suspense fallback={<div aria-hidden="true" className="skeleton-pulse mt-4 h-28 rounded-[0.375rem] bg-(--c-surface)" />}>
            <PricesBand dataPromise={dataPromise} />
          </Suspense>
        }
      />
      <Suspense
        key={`${params.q ?? ""}:${params.profit ?? ""}:${params.page ?? ""}`}
        fallback={<WorkspaceSkeleton filters={1} rows={10} />}
      >
        <Loader dataPromise={dataPromise} />
      </Suspense>
    </>
  );
}

const percent = (move: number) => `${signedNumber(Math.round(move * 100))}%`;

/** Luna prețurilor: cât s-au mișcat costul și prețul și dacă profitul a ținut pasul. */
async function PricesBand({ dataPromise }: { dataPromise: Promise<PriceHistoryData> }) {
  const { month } = await dataPromise;
  const moves = [
    month.cost !== null ? `costul ${percent(month.cost)}` : null,
    month.sale !== null ? `prețul de vânzare ${percent(month.sale)}` : null,
  ].filter(Boolean);
  return (
    <div className="mt-4">
      <BandFigure
        label="Schimbate în ultimele 30 de zile"
        value={countOf(month.count, "un preț", "prețuri")}
        note={moves.length > 0 ? `în medie ${moves.join(", ")}` : null}
      />
      <BandParts
        label="Profitul pe bucată după schimbare"
        parts={[
          { label: "Profit mai mare pe bucată", value: formatNumber(month.up), amount: month.up, tone: "green" },
          { label: "Același profit", value: formatNumber(month.same), amount: month.same, tone: "gray" },
          { label: "Profit mai mic pe bucată", value: formatNumber(month.down), amount: month.down, tone: "red" },
        ]}
      />
    </div>
  );
}

function pageHref({ q, profit }: { q: string; profit?: string }, page = 1) {
  const query = new URLSearchParams();
  if (q) query.set("q", q);
  if (profit) query.set("profit", profit);
  if (page > 1) query.set("page", String(page));
  const search = query.toString();
  return search ? `/crm/preturi?${search}` : "/crm/preturi";
}

async function Loader({ dataPromise }: { dataPromise: Promise<PriceHistoryData> }) {
  const [data, photoOf] = await Promise.all([dataPromise, getPhotoOf()]);
  const { filters } = data;
  const start = data.total === 0 ? 0 : (data.page - 1) * data.pageSize + 1;
  const end = Math.min(data.page * data.pageSize, data.total);

  return (
    <section className="motion-page grid grid-cols-1 gap-3 p-4 lg:px-6">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <FilterTabs
          label="După profitul pe bucată"
          tabs={[
            { key: "toate", label: "Toate", href: pageHref({ q: filters.q }), active: !filters.profit },
            { key: "scazut", label: "Profit mai mic", tone: "red", href: pageHref({ q: filters.q, profit: "scazut" }), active: filters.profit === "scazut" },
            { key: "crescut", label: "Profit mai mare", tone: "green", href: pageHref({ q: filters.q, profit: "crescut" }), active: filters.profit === "crescut" },
          ]}
        />
        <form action="/crm/preturi" method="get" className="flex flex-wrap items-center gap-2">
          {filters.profit ? <input type="hidden" name="profit" value={filters.profit} /> : null}
          <FilterField icon={<Search />} label="Caută produs" active={Boolean(filters.q)}>
            <input
              className={`${filterControlCls} w-44 cursor-text sm:w-60`}
              type="search"
              name="q"
              defaultValue={filters.q}
              placeholder="Cod sau denumire"
            />
          </FilterField>
          <FilterSubmit label="Caută" />
          {filters.q ? <FilterReset href={pageHref({ q: "", profit: filters.profit })} /> : null}
        </form>
      </div>

      <div className="overflow-hidden crm-card">
        {data.changes.length === 0 ? (
          filters.q || filters.profit ? (
            <EmptyState title="Nicio schimbare de preț găsită" part="p14913-0">
              Nicio piesă din filtrele astea nu și-a schimbat prețul. Încearcă doar codul sau revino la „Toate”.
            </EmptyState>
          ) : (
            <EmptyState title="Niciun preț schimbat încă" part="p14913-0">
              Se scrie singur aici: când editezi prețul unei piese și când o recepție vine cu alt cost.
            </EmptyState>
          )
        ) : (
          <table data-acts="none" className="crm-table-cards w-full text-left text-sm">
            <thead className="border-b border-(--c-line) bg-(--c-surface-2) max-lg:hidden">
              <tr>
                <TableHead>Piesa</TableHead>
                <TableHead align="right">Cost de aducere</TableHead>
                <TableHead align="right">Preț de vânzare</TableHead>
                <TableHead align="right">Profit pe bucată</TableHead>
                <TableHead>Când și cine</TableHead>
              </tr>
            </thead>
            <tbody className="divide-y divide-(--c-line-2)">
              {data.changes.map((change) => {
                const profit = unitProfit(change);
                const way = profit ? Math.sign(profit.after - profit.before) : 0;
                return (
                  <tr key={change.id}>
                    <TableCell className="cell-doc lg:w-[38%]"><PartCell product={change.product} photoOf={photoOf} /></TableCell>
                    <TableCell align="right" className="cell-body max-lg:text-left">
                      <PriceMove name="Cost" before={change.costBefore} after={change.costAfter} />
                    </TableCell>
                    <TableCell align="right" className="cell-pay max-lg:text-left">
                      <PriceMove name="Preț" before={change.saleBefore} after={change.saleAfter} />
                      {change.euroBefore !== change.euroAfter ? (
                        <PriceMove name="În euro" before={change.euroBefore} after={change.euroAfter} unit="EUR" />
                      ) : null}
                    </TableCell>
                    <TableCell align="right" className="cell-sum">
                      {profit ? (
                        <span className={way > 0 ? "text-(--c-green)" : way < 0 ? "text-(--c-red)" : ""}>
                          <PriceMove name="Profit" before={profit.before} after={profit.after} />
                        </span>
                      ) : (
                        <span className="text-(--c-muted) max-lg:hidden">lipsește un preț</span>
                      )}
                    </TableCell>
                    <TableCell className="cell-acts whitespace-nowrap text-(--c-muted) max-lg:text-right max-lg:text-xs">
                      {dateTimeFormat.format(change.createdAt)}
                      <span className="block text-xs max-lg:hidden">{change.changedByName ?? "automat"}</span>
                    </TableCell>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <Pagination
        page={data.page}
        pageCount={data.pageCount}
        hrefFor={(target) => pageHref(filters, target)}
        summary={data.total > data.pageSize ? `${start}–${end} din ${formatNumber(data.total)}` : null}
      />
    </section>
  );
}

/** „317 → 342 lei, +8%"; o valoare care n-a mișcat rămâne scrisă, dar stinsă. */
function PriceMove({ name, before, after, unit = "lei" }: { name: string; before: number | null; after: number | null; unit?: string }) {
  const label = <span className="mr-1.5 text-xs font-normal text-(--c-muted) lg:sr-only">{name}</span>;
  if (before === after) {
    return <p className="whitespace-nowrap tabular-nums text-(--c-muted)">{label}{after === null ? "fără preț" : `${formatMoney(after)} ${unit}`}</p>;
  }
  const move = percentMove(before, after);
  return (
    <p className="whitespace-nowrap tabular-nums">
      {label}
      <span className="text-(--c-muted)">{before === null ? "fără preț" : formatMoney(before)}</span>
      <ArrowRight className="mx-1 inline size-3.5 align-[-0.15em] text-(--c-muted-2)" aria-label="acum" />
      <span className="font-semibold">{after === null ? "fără preț" : `${formatMoney(after)} ${unit}`}</span>
      {move !== null ? <span className="ml-1.5 inline-block min-w-9 text-xs text-(--c-muted)">{percent(move)}</span> : null}
    </p>
  );
}
