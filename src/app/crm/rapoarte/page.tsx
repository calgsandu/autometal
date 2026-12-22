import Link from "next/link";
import { Suspense } from "react";
import { Boxes, Coins, Package, PiggyBank, TrendingUp } from "lucide-react";
import { CurrencyWidget } from "@/app/rapoarte/currency-widget";
import { getReportsData, type ReportsData } from "@/lib/reports/queries";
import { canManageStaff } from "@/lib/roles";
import { CrmHeader } from "../_components/section-header";
import { requireCrmSection } from "../_components/guard";
import { DailyMetric, ExportLink, TableCell, WorkspaceSkeleton, adminRowCls } from "../_components/ui";
import { formatMoney, formatNumber, formatText } from "../_components/format";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function ReportsPage() {
  const appUser = await requireCrmSection("rapoarte");
  const canBackup = canManageStaff(appUser.role);
  const dataPromise = getReportsData();

  return (
    <>
      <CrmHeader section="rapoarte" role={appUser.role}>
        {canBackup ? <ExportLink href="/api/export/backup" label="Backup complet (Excel)" /> : null}
      </CrmHeader>
      <Suspense fallback={<WorkspaceSkeleton cards={4} rows={6} />}>
        <Loader dataPromise={dataPromise} />
      </Suspense>
    </>
  );
}

async function Loader({ dataPromise }: { dataPromise: Promise<ReportsData> }) {
  const data = await dataPromise;
  return <ReportsWorkspace data={data} />;
}

function ReportsWorkspace({ data }: { data: ReportsData }) {
  const estimatedMarginLei = Math.max(data.stockValueLei - data.costLei, 0);

  return (
    <section className="motion-page grid grid-cols-1 gap-4 p-4 lg:px-6 lg:py-3">
      <div className="stat-strip grid grid-cols-2 lg:grid-cols-5">
        <DailyMetric
          icon={Package}
          label="Produse în catalog"
          value={formatNumber(data.totalProducts)}
          hint={`${formatNumber(data.totalStock)} buc. în stoc`}
        />
        <DailyMetric
          icon={Boxes}
          label="Cost achiziție stoc"
          value={`${formatMoney(data.costLei)} lei`}
          hint={data.valueEur > 0 ? `${formatMoney(data.valueEur)} EUR listă` : "valoare de intrare"}
        />
        <DailyMetric
          icon={Coins}
          label="Valoare vânzare stoc"
          value={`${formatMoney(data.stockValueLei)} lei`}
          hint="la preț de raft"
        />
        <DailyMetric
          icon={PiggyBank}
          label="Marjă potențială stoc"
          value={`${formatMoney(estimatedMarginLei)} lei`}
          hint={
            data.stockValueLei > 0
              ? `${Math.round((estimatedMarginLei / data.stockValueLei) * 100)}% din preț vânzare`
              : undefined
          }
        />
        <DailyMetric
          icon={TrendingUp}
          label="Vânzări 30 zile"
          value={formatNumber(data.sales30Count)}
          hint={`${formatMoney(data.sales30Lei)} lei vânduți net`}
        />
      </div>

      <CurrencyWidget valueLei={data.stockValueLei} rates={data.rates} />

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="overflow-hidden crm-card">
          <div className="border-b border-(--c-line-2) px-4 py-3 font-semibold text-(--c-ink)">Stoc pe depozit</div>
          <table className="w-full border-collapse text-left text-sm">
            <tbody>
              {data.warehouseStock.map((w) => {
                const max = Math.max(...data.warehouseStock.map((x) => x.total_quantity), 1);
                return (
                  <tr key={w.id} className={adminRowCls}>
                    <TableCell className="font-medium">
                      {w.name}
                      <div className="mt-1.5 h-1.5 w-full max-w-56 rounded-full bg-(--c-line-2)">
                        <div
                          className="h-1.5 rounded-full bg-(--c-accent)"
                          style={{ width: `${Math.max((w.total_quantity / max) * 100, w.total_quantity > 0 ? 4 : 0)}%` }}
                        />
                      </div>
                    </TableCell>
                    <TableCell align="right" className="tabular-nums font-semibold">{formatNumber(w.total_quantity)}</TableCell>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="overflow-hidden crm-card">
          <div className="flex items-center justify-between gap-2 border-b border-(--c-line-2) px-4 py-3">
            <span className="font-semibold text-(--c-ink)">
              Produse sub stocul minim
              <span className="ml-2 text-xs font-normal text-(--c-muted-2)">prag per produs, implicit 3</span>
            </span>
            <Link
              href="/crm/de-comandat"
              className="text-xs font-semibold text-(--c-accent-strong) hover:underline"
            >
              Vezi De comandat →
            </Link>
          </div>
          <div className="max-h-96 overflow-y-auto">
            <table className="w-full border-collapse text-left text-sm">
              <tbody>
                {data.lowStock.map((p) => (
                  <tr key={p.id} className={adminRowCls}>
                    <TableCell className="font-mono text-xs">
                      <Link
                        href={`/crm/produse?q=${encodeURIComponent(p.code || p.description)}`}
                        className="font-semibold text-(--c-accent-strong) hover:underline"
                      >
                        {formatText(p.code)}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Link
                        href={`/crm/produse?q=${encodeURIComponent(p.code || p.description)}`}
                        className="hover:text-(--c-accent-strong) hover:underline"
                      >
                        {p.description}
                      </Link>
                    </TableCell>
                    <TableCell align="right" className="whitespace-nowrap tabular-nums font-semibold">
                      <span className={(p.stock ?? 0) <= 0 ? "text-(--c-red)" : ""}>{p.stock ?? 0}</span>
                      <span className="font-normal text-(--c-muted-2)"> / prag {p.min_stock}</span>
                    </TableCell>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}

