import { Suspense } from "react";
import { getVatReportData, type VatReportData } from "@/lib/reports/vat";
import { BarStrip, StripLegend } from "../_components/bar-strip";
import { CrmHeader } from "../_components/section-header";
import { requireCrmSection } from "../_components/guard";
import { BandFigure, BandStats, EmptyState, TableCell, TableHead, WorkspaceSkeleton } from "../_components/ui";
import { countOf, formatMoney, formatNumber } from "../_components/format";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function VatPage() {
  const appUser = await requireCrmSection("tva");
  const dataPromise = getVatReportData();

  return (
    <>
      <CrmHeader
        section="tva"
        role={appUser.role}
        hero={
          <Suspense fallback={<div aria-hidden="true" className="skeleton-pulse mt-4 h-40 rounded-[0.375rem] bg-(--c-surface)" />}>
            <VatBand dataPromise={dataPromise} />
          </Suspense>
        }
      />
      <Suspense fallback={<WorkspaceSkeleton rows={8} />}>
        <VatWork dataPromise={dataPromise} />
      </Suspense>
    </>
  );
}

const shortMonth = new Intl.DateTimeFormat("ro-MD", { timeZone: "UTC", month: "short" });

/** Luna care se declară acum e cifra mare; anul stă lângă ea, lună cu lună. */
async function VatBand({ dataPromise }: { dataPromise: Promise<VatReportData> }) {
  const data = await dataPromise;
  if (!data.vatPayer) return null;
  const [current] = data.months;

  return (
    <div className="mt-4 grid items-end gap-x-12 gap-y-5 lg:grid-cols-[auto_minmax(0,1fr)]">
      <div className="grid gap-4">
        <BandFigure
          label={`TVA colectată în ${current.label}`}
          value={`${formatMoney(current.netVat)} lei`}
          note={`cota ${Math.round(data.vatRate * 100)}%`}
        />
        <BandStats
          stats={[
            { label: "În 12 luni", value: `${formatNumber(data.totals.netVat)} lei`, hint: "după retururi" },
            { label: "Vândut în 12 luni", value: `${formatNumber(data.totals.salesGross)} lei`, hint: countOf(data.totals.salesCount, "o vânzare", "vânzări") },
            ...(data.totals.returnsVat > 0 ? [{ label: "TVA din retururi", value: `− ${formatMoney(data.totals.returnsVat)} lei` }] : []),
          ]}
        />
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-x-6 text-xs text-(--c-muted)">
          <span>Pe luni</span>
          <StripLegend items={[{ label: "vânzări, cu TVA" }, { label: "din care TVA", part: true }]} />
        </div>
        <BarStrip
          label="Vânzări și TVA pe luni"
          format={formatNumber}
          bars={[...data.months].reverse().map((month) => {
            const name = shortMonth.format(new Date(month.key)).replace(".", "");
            return {
              key: month.key,
              label: month.key.endsWith("-01") ? `${name} ${month.key.slice(2, 4)}` : name,
              value: month.salesGross,
              part: month.salesVat,
              tip: `${month.label}: ${formatNumber(month.salesGross)} lei, TVA ${formatMoney(month.salesVat)} lei`,
            };
          })}
        />
      </div>
    </div>
  );
}

async function VatWork({ dataPromise }: { dataPromise: Promise<VatReportData> }) {
  const data = await dataPromise;
  // Lunile goale nu ocupă câte un rând de zerouri: se strâng într-unul singur, la capăt.
  const busy = data.months.filter((month) => month.salesCount + month.returnsCount + month.invoicesCount > 0);
  const idle = data.months.filter((month) => !busy.includes(month)).reverse();

  if (!data.vatPayer || busy.length === 0) {
    return (
      <div className="motion-page p-4 lg:px-6">
        <div className="crm-card">
          {data.vatPayer ? (
            <EmptyState title="Nicio vânzare în ultimele 12 luni" part="p41702-1">
              TVA colectată se adună singură din vânzări, lună cu lună.
            </EmptyState>
          ) : (
            <EmptyState title="Firma nu plătește TVA">
              Registrul se calculează doar după ce în setările firmei (<code>COMPANY.vatPayer</code>) TVA e pornit.
            </EmptyState>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="motion-page p-4 lg:px-6">
      <section className="overflow-hidden crm-card">
        <table className="crm-table w-full border-collapse text-left text-sm">
          <thead className="border-b border-(--c-line-2) bg-(--c-surface-2)">
            <tr>
              <TableHead>Luna</TableHead>
              <TableHead align="right">Vândut</TableHead>
              <TableHead align="right" secondary>Fără TVA</TableHead>
              <TableHead align="right" secondary>TVA din vânzări</TableHead>
              <TableHead align="right" secondary>Retururi</TableHead>
              <TableHead align="right" secondary>TVA din retururi</TableHead>
              <TableHead align="right">TVA colectată</TableHead>
              <TableHead align="right" secondary>Din care cu proformă</TableHead>
            </tr>
          </thead>
          <tbody>
            {busy.map((month) => (
              <VatRow key={month.key} label={month.label} row={month} />
            ))}
            {idle.length > 0 ? (
              <tr className="border-t border-(--c-line-2)">
                <td colSpan={8} className="px-4 py-2 text-(--c-muted)">
                  Fără nicio mișcare: {idle.map((month) => month.label).join(", ")}.
                </td>
              </tr>
            ) : null}
          </tbody>
          <tfoot className="border-t border-(--c-line-strong) bg-(--c-surface-2) font-semibold">
            <VatRow label="Total, 12 luni" row={data.totals} />
          </tfoot>
        </table>
      </section>
      <p className="mt-3 max-w-[75ch] text-sm text-(--c-muted)">
        TVA colectată e cea din vânzări minus cea din retururi. TVA de la achiziții nu e scăzută aici, o adaugă contabilul.
      </p>
    </div>
  );
}

function VatRow({
  label,
  row,
}: {
  label: string;
  row: Pick<
    VatReportData["months"][number],
    "salesCount" | "salesGross" | "salesNet" | "salesVat" | "returnsGross" | "returnsVat" | "netVat" | "invoicesCount" | "invoicesGross"
  >;
}) {
  return (
    <tr className="motion-table-row border-t border-(--c-line-2) first:border-t-0 hover:bg-(--c-surface-2)">
      <TableCell>
        <span className="block font-semibold first-letter:uppercase">{label}</span>
        <span className="block text-xs font-normal text-(--c-muted)">{countOf(row.salesCount, "o vânzare", "vânzări")}</span>
      </TableCell>
      <TableCell align="right" className="whitespace-nowrap tabular-nums">{formatMoney(row.salesGross)} lei</TableCell>
      <TableCell align="right" secondary className="tabular-nums text-(--c-muted)">{formatMoney(row.salesNet)}</TableCell>
      <TableCell align="right" secondary className="tabular-nums">{formatMoney(row.salesVat)}</TableCell>
      <TableCell align="right" secondary className="tabular-nums text-(--c-muted)">{row.returnsGross > 0 ? formatMoney(row.returnsGross) : ""}</TableCell>
      <TableCell align="right" secondary className="tabular-nums">{row.returnsVat > 0 ? `− ${formatMoney(row.returnsVat)}` : ""}</TableCell>
      <TableCell align="right" className="whitespace-nowrap font-semibold tabular-nums">{formatMoney(row.netVat)} lei</TableCell>
      <TableCell align="right" secondary className="tabular-nums text-(--c-muted)">
        {row.invoicesCount > 0 ? `${formatMoney(row.invoicesGross)} (${formatNumber(row.invoicesCount)})` : ""}
      </TableCell>
    </tr>
  );
}
