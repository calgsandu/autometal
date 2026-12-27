import { Suspense } from "react";
import { getStatsData, type StatsData } from "@/lib/stats/queries";
import { getPartnerProfitData, type PartnerProfitData } from "@/lib/reports/partner-profit";
import { canWriteCatalog } from "@/lib/roles";
import { getPhotoOf } from "@/lib/vitrina/photos";
import { BarStrip, StripLegend } from "../_components/bar-strip";
import { CrmHeader } from "../_components/section-header";
import { requireCrmSection } from "../_components/guard";
import { BandFigure, BandStats, EmptyState, FilterTabs, PartThumb, TableCell, TableHead, WorkspaceSkeleton } from "../_components/ui";
import { countOf, formatDate, formatNumber } from "../_components/format";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const periods = [
  { id: "zile", label: "Pe zile", rows: (data: StatsData) => data.daily, note: "ultimele 14 zile cu vânzări" },
  { id: "saptamani", label: "Pe săptămâni", rows: (data: StatsData) => data.weekly, note: "ultimele 8 săptămâni" },
  { id: "luni", label: "Pe luni", rows: (data: StatsData) => data.monthly, note: "ultimele 12 luni" },
] as const;
type Period = (typeof periods)[number];
type PeriodRow = StatsData["daily"][number];

const shortMonth = new Intl.DateTimeFormat("ro-MD", { timeZone: "UTC", month: "short" });

/** Sub bară încape puțin: „27", „S 52", „dec". Data întreagă apare la trecerea cu mausul. */
function shortLabel(period: Period["id"], key: string) {
  if (period === "saptamani") return `S ${Number(key.split("-W")[1])}`;
  const month = shortMonth.format(new Date(key.slice(0, 7))).replace(".", "");
  if (period === "luni") return key.endsWith("-01") ? `${month} ${key.slice(2, 4)}` : month;
  return key.endsWith("-01") ? `1 ${month}` : String(Number(key.slice(8)));
}

export default async function StatsPage({ searchParams }: { searchParams: Promise<{ pe?: string }> }) {
  const appUser = await requireCrmSection("statistici");
  const { pe } = await searchParams;
  const period = periods.find((item) => item.id === pe) ?? periods[0];
  const canModify = canWriteCatalog(appUser.role);
  const dataPromise = getStatsData();
  const partnerProfitPromise = canModify ? getPartnerProfitData() : null;

  return (
    <>
      <CrmHeader
        section="statistici"
        role={appUser.role}
        hero={
          <Suspense fallback={<div aria-hidden="true" className="skeleton-pulse mt-4 h-44 rounded-[0.375rem] bg-(--c-surface)" />}>
            <StatsBand dataPromise={dataPromise} period={period} canModify={canModify} />
          </Suspense>
        }
      />
      <Suspense fallback={<WorkspaceSkeleton rows={6} />}>
        <StatsWork dataPromise={dataPromise} partnerProfitPromise={partnerProfitPromise} period={period} canModify={canModify} />
      </Suspense>
    </>
  );
}

const percent = (part: number, whole: number) => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : "");

async function StatsBand({ dataPromise, period, canModify }: { dataPromise: Promise<StatsData>; period: Period; canModify: boolean }) {
  const data = await dataPromise;
  const { last30 } = data;
  const rows = [...period.rows(data)].reverse();

  return (
    <div className="mt-4 grid items-end gap-x-12 gap-y-5 lg:grid-cols-[auto_minmax(0,1fr)]">
      <div className="grid gap-4">
        <BandFigure
          label="Venit net în ultimele 30 de zile"
          value={`${formatNumber(last30.revenueLei)} lei`}
          note={`din ${countOf(last30.salesCount, "o vânzare", "vânzări")}`}
        />
        <BandStats
          stats={[
            ...(canModify
              ? [{ label: "Profit", value: `${formatNumber(last30.profitLei)} lei`, hint: `${percent(last30.profitLei, last30.revenueLei)} din venit` }]
              : []),
            { label: "Vânzarea medie", value: `${formatNumber(last30.avgSaleLei)} lei`, hint: countOf(last30.quantity, "o piesă vândută", "piese vândute") },
            { label: "Retururi", value: formatNumber(data.returnsCount), hint: `${formatNumber(data.returnsLei)} lei` },
          ]}
        />
      </div>
      <div className="min-w-0">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
          <FilterTabs
            label="Cum se adună vânzările"
            tabs={periods.map((item) => ({
              key: item.id,
              href: item.id === "zile" ? "/crm/statistici" : `/crm/statistici?pe=${item.id}`,
              label: item.label,
              active: item.id === period.id,
            }))}
          />
          {canModify ? <StripLegend items={[{ label: "venit net" }, { label: "din care profit", part: true }]} /> : null}
        </div>
        <BarStrip
          label={`Venit net ${period.label.toLowerCase()}`}
          format={formatNumber}
          bars={rows.map((row) => ({
            key: row.key,
            label: shortLabel(period.id, row.key),
            value: row.revenueLei,
            part: canModify ? row.profitLei : undefined,
            tip: `${row.label}: ${formatNumber(row.revenueLei)} lei${canModify ? `, profit ${formatNumber(row.profitLei)} lei` : ""}`,
          }))}
        />
      </div>
    </div>
  );
}

async function StatsWork({
  dataPromise,
  partnerProfitPromise,
  period,
  canModify,
}: {
  dataPromise: Promise<StatsData>;
  partnerProfitPromise: Promise<PartnerProfitData> | null;
  period: Period;
  canModify: boolean;
}) {
  const [data, partnerProfit] = await Promise.all([dataPromise, partnerProfitPromise]);
  if (data.monthly.length === 0) {
    return (
      <div className="p-4 lg:px-6">
        <div className="crm-card">
          <EmptyState title="Încă nu sunt vânzări de socotit" part="p41702-1">
            După primele vânzări apar aici zilele bune, piesele cele mai cerute și clienții care aduc banii.
          </EmptyState>
        </div>
      </div>
    );
  }
  return (
    <div className="motion-page grid items-start gap-4 p-4 lg:px-6 xl:grid-cols-[minmax(0,1fr)_30rem]">
      <PeriodTable title={`${period.label}, ${period.note}`} rows={period.rows(data)} canModify={canModify} />
      <TopProducts products={data.topProducts} />
      {partnerProfit ? <PartnerProfit rows={partnerProfit} /> : null}
    </div>
  );
}

function PeriodTable({ title, rows, canModify }: { title: string; rows: PeriodRow[]; canModify: boolean }) {
  return (
    <section className="overflow-hidden crm-card">
      <h2 className="px-4 py-2.5 font-semibold">{title}</h2>
      <table className="crm-table w-full border-collapse text-left text-sm">
        <thead className="border-y border-(--c-line-2) bg-(--c-surface-2)">
          <tr>
            <TableHead>Perioada</TableHead>
            <TableHead align="right">Vânzări</TableHead>
            <TableHead align="right" secondary>Piese</TableHead>
            <TableHead align="right">Venit</TableHead>
            {canModify ? <TableHead align="right" secondary>Cost</TableHead> : null}
            {canModify ? <TableHead align="right">Profit</TableHead> : null}
            {canModify ? <TableHead align="right" secondary>Marjă</TableHead> : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key} className="motion-table-row border-t border-(--c-line-2) first:border-t-0 hover:bg-(--c-surface-2)">
              <TableCell className="whitespace-nowrap font-medium first-letter:uppercase">{row.label}</TableCell>
              <TableCell align="right" className="tabular-nums">{formatNumber(row.salesCount)}</TableCell>
              <TableCell align="right" secondary className="tabular-nums">{formatNumber(row.quantity)}</TableCell>
              <TableCell align="right" className="whitespace-nowrap font-semibold tabular-nums">{formatNumber(row.revenueLei)} lei</TableCell>
              {canModify ? (
                <>
                  <TableCell align="right" secondary className="whitespace-nowrap tabular-nums text-(--c-muted)">{formatNumber(row.costLei)} lei</TableCell>
                  <TableCell align="right" className={`whitespace-nowrap font-semibold tabular-nums ${row.profitLei < 0 ? "text-(--c-red)" : "text-(--c-green)"}`}>
                    {formatNumber(row.profitLei)} lei
                  </TableCell>
                  <TableCell align="right" secondary className="tabular-nums text-(--c-muted)">{percent(row.profitLei, row.revenueLei)}</TableCell>
                </>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/** Ce se cere cel mai des: poza, câte bucăți și câți bani, cu bara față de prima. */
async function TopProducts({ products }: { products: StatsData["topProducts"] }) {
  const photoOf = await getPhotoOf();
  const most = Math.max(...products.map((product) => product.quantity), 1);
  return (
    <section className="overflow-hidden crm-card">
      <h2 className="flex items-baseline justify-between gap-4 px-4 py-2.5 font-semibold">
        Cele mai cerute piese <span className="text-sm font-normal text-(--c-muted)">30 de zile</span>
      </h2>
      {products.length === 0 ? (
        <p className="border-t border-(--c-line-2) px-4 py-6 text-sm text-(--c-muted)">Nicio vânzare în ultimele 30 de zile.</p>
      ) : (
        <ol className="text-sm">
          {products.map((product) => {
            // Eticheta vine din SQL ca „cod · denumire"; fără cod rămâne doar denumirea.
            const [code, ...name] = product.label.split(" · ");
            return (
              <li key={product.productId} className="grid grid-cols-[2.75rem_minmax(0,1fr)_auto] items-center gap-x-3 border-t border-(--c-line-2) px-4 py-2">
                <PartThumb src={photoOf({ id: product.productId, code: name.length > 0 ? code : null })} />
                <div className="min-w-0">
                  <p className="truncate" title={product.label}>
                    {name.length > 0 ? <><span className="font-semibold">{code}</span> {name.join(" · ")}</> : code}
                  </p>
                  <span className="crm-bar mt-1.5 max-w-64"><span style={{ width: `${(product.quantity / most) * 100}%` }} /></span>
                </div>
                <p className="text-right leading-tight">
                  <span className="block font-semibold tabular-nums">{formatNumber(product.quantity)} buc.</span>
                  <span className="whitespace-nowrap text-xs tabular-nums text-(--c-muted)">{formatNumber(product.revenueLei)} lei</span>
                </p>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

/** Cine aduce banii: venit, profit și marjă pe client, pe ultimul an. */
function PartnerProfit({ rows }: { rows: PartnerProfitData }) {
  if (rows.length === 0) return null;
  // Clienții de tejghea nu sunt un client: rândul lor stă primul și nu strică scara barelor.
  const sorted = [...rows].sort((a, b) => Number(b.partnerId === null) - Number(a.partnerId === null) || b.profitLei - a.profitLei);
  const most = Math.max(...rows.filter((row) => row.partnerId).map((row) => row.profitLei), 1);
  return (
    <section className="overflow-hidden crm-card xl:col-span-2">
      <h2 className="flex items-baseline justify-between gap-4 px-4 py-2.5 font-semibold">
        Cine aduce banii <span className="text-sm font-normal text-(--c-muted)">profit pe client, 12 luni</span>
      </h2>
      <table className="crm-table w-full border-collapse text-left text-sm">
        <thead className="border-y border-(--c-line-2) bg-(--c-surface-2)">
          <tr>
            <TableHead>Client</TableHead>
            <TableHead align="right">Profit</TableHead>
            <TableHead secondary className="lg:w-1/4"><span className="sr-only">Cât din cel mai bun client</span></TableHead>
            <TableHead align="right">Venit</TableHead>
            <TableHead align="right" secondary>Cost</TableHead>
            <TableHead align="right" secondary>Marjă</TableHead>
            <TableHead align="right" secondary>Vânzări</TableHead>
            <TableHead align="right" secondary>Piese</TableHead>
            <TableHead align="right" secondary>Ultima vânzare</TableHead>
          </tr>
        </thead>
        <tbody>
          {sorted.map((row) => (
            <tr key={row.partnerId ?? "tejghea"} className="motion-table-row border-t border-(--c-line-2) first:border-t-0 hover:bg-(--c-surface-2)">
              <TableCell className="font-medium">{row.name}</TableCell>
              <TableCell align="right" className={`whitespace-nowrap font-semibold tabular-nums ${row.profitLei < 0 ? "text-(--c-red)" : "text-(--c-green)"}`}>
                {formatNumber(row.profitLei)} lei
              </TableCell>
              <TableCell secondary>
                {row.partnerId ? <span className="crm-bar"><span style={{ width: `${(Math.max(row.profitLei, 0) / most) * 100}%` }} /></span> : null}
              </TableCell>
              <TableCell align="right" className="whitespace-nowrap font-semibold tabular-nums">{formatNumber(row.revenueLei)} lei</TableCell>
              <TableCell align="right" secondary className="whitespace-nowrap tabular-nums text-(--c-muted)">{formatNumber(row.costLei)} lei</TableCell>
              <TableCell align="right" secondary className="tabular-nums text-(--c-muted)">
                {row.marginPercent === null ? "" : `${Math.round(row.marginPercent)}%`}
              </TableCell>
              <TableCell align="right" secondary className="tabular-nums">{formatNumber(row.salesCount)}</TableCell>
              <TableCell align="right" secondary className="tabular-nums">{formatNumber(row.quantity)}</TableCell>
              <TableCell align="right" secondary className="whitespace-nowrap text-(--c-muted)">{row.lastSale ? formatDate(row.lastSale) : ""}</TableCell>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
