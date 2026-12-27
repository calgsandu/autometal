import Link from "next/link";
import { Suspense } from "react";
import { CurrencyWidget } from "@/app/rapoarte/currency-widget";
import { getReportsData, type ReportsData } from "@/lib/reports/queries";
import { canManageStaff } from "@/lib/roles";
import { getPhotoOf } from "@/lib/vitrina/photos";
import { CrmHeader } from "../_components/section-header";
import { requireCrmSection } from "../_components/guard";
import { BandParts, BandStats, EmptyState, ExportLink, PartThumb, WorkspaceSkeleton, smallButtonCls } from "../_components/ui";
import { countOf, formatNumber } from "../_components/format";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function ReportsPage() {
  const appUser = await requireCrmSection("rapoarte");
  const dataPromise = getReportsData();

  return (
    <>
      <CrmHeader
        section="rapoarte"
        role={appUser.role}
        shelves
        hero={
          <Suspense fallback={<div aria-hidden="true" className="skeleton-pulse mt-4 h-36 rounded-[0.375rem] bg-(--c-surface)" />}>
            <StockBand dataPromise={dataPromise} />
          </Suspense>
        }
      >
        {canManageStaff(appUser.role) ? <ExportLink href="/api/export/backup" label="Backup complet (Excel)" /> : null}
      </CrmHeader>
      <Suspense fallback={<WorkspaceSkeleton rows={6} />}>
        <ReportsWork dataPromise={dataPromise} />
      </Suspense>
    </>
  );
}

/** Banii care stau în marfă: cât a costat și cât rămâne dacă se vinde la prețul de raft. */
async function StockBand({ dataPromise }: { dataPromise: Promise<ReportsData> }) {
  const data = await dataPromise;
  const margin = Math.max(data.stockValueLei - data.costLei, 0);

  return (
    <div className="mt-3">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <CurrencyWidget valueLei={data.stockValueLei} rates={data.rates} />
        <BandStats
          stats={[
            { label: "Bucăți în depozite", value: formatNumber(data.totalStock), hint: `din ${countOf(data.totalProducts, "un produs", "produse")}` },
            {
              label: "Vândut în 30 de zile",
              value: `${formatNumber(data.sales30Lei)} lei`,
              hint: `${countOf(data.sales30Count, "o vânzare", "vânzări")}, după retururi`,
            },
            ...(data.valueEur > 0 ? [{ label: "La preț de listă", value: `${formatNumber(data.valueEur)} €` }] : []),
          ]}
        />
      </div>
      <BandParts
        label="Costul mărfii și adaosul"
        parts={[
          { label: "a costat", value: `${formatNumber(data.costLei)} lei`, amount: Math.min(data.costLei, data.stockValueLei || data.costLei), tone: "gray" },
          {
            label: "adaos dacă se vinde toată",
            value: `${formatNumber(margin)} lei`,
            amount: margin,
            tone: "blue",
            note: data.stockValueLei > 0 ? `${Math.round((margin / data.stockValueLei) * 100)}% din preț` : undefined,
          },
        ]}
      />
    </div>
  );
}

async function ReportsWork({ dataPromise }: { dataPromise: Promise<ReportsData> }) {
  const data = await dataPromise;
  return (
    <div className="motion-page grid items-start gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:px-6">
      <WarehouseShares warehouses={data.warehouseStock} />
      <LowStock parts={data.lowStock} />
    </div>
  );
}

function WarehouseShares({ warehouses }: { warehouses: ReportsData["warehouseStock"] }) {
  const total = warehouses.reduce((sum, warehouse) => sum + warehouse.total_quantity, 0);
  return (
    <section className="crm-card p-4">
      <h2 className="font-semibold">Unde stă marfa</h2>
      <ul className="mt-3 grid gap-3.5 text-sm">
        {[...warehouses]
          .sort((a, b) => b.total_quantity - a.total_quantity)
          .map((warehouse) => (
            <li key={warehouse.id}>
              <p className="flex items-baseline justify-between gap-4">
                <span className="font-medium">{warehouse.name}</span>
                <span className="whitespace-nowrap tabular-nums">
                  <span className="font-semibold">{formatNumber(warehouse.total_quantity)}</span> buc.
                  <span className="ml-2 inline-block w-9 text-right text-(--c-muted)">
                    {total > 0 ? `${Math.round((warehouse.total_quantity / total) * 100)}%` : ""}
                  </span>
                </span>
              </p>
              <span className="crm-bar mt-1.5">
                <span style={{ width: `${total > 0 ? (warehouse.total_quantity / total) * 100 : 0}%` }} />
              </span>
            </li>
          ))}
      </ul>
    </section>
  );
}

/** Ce se termină: cât mai e față de pragul fiecărei piese. */
async function LowStock({ parts }: { parts: ReportsData["lowStock"] }) {
  const photoOf = await getPhotoOf();
  const gone = parts.filter((part) => (part.stock ?? 0) <= 0).length;
  if (parts.length === 0) {
    return (
      <div className="crm-card">
        <EmptyState title="Nicio piesă sub prag">Când o piesă scade sub stocul ei minim, apare aici și la „De comandat”.</EmptyState>
      </div>
    );
  }
  return (
    <section className="overflow-hidden crm-card">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2.5">
        <h2 className="font-semibold">
          Se termină{" "}
          <span className="text-sm font-normal text-(--c-muted)">
            {parts.length === 200
              ? "primele 200, cele mai goale"
              : `${formatNumber(parts.length)} sub prag${gone > 0 ? `, ${formatNumber(gone)} fără nicio bucată` : ""}`}
          </span>
        </h2>
        <Link href="/crm/de-comandat" className={smallButtonCls}>Fă comanda</Link>
      </div>
      <ul className="max-h-[34rem] overflow-y-auto border-t border-(--c-line-2) text-sm">
        {parts.map((part) => {
          const stock = part.stock ?? 0;
          return (
            <li key={part.id} className="border-t border-(--c-line-2) first:border-t-0">
              <Link
                href={`/crm/produse?q=${encodeURIComponent(part.code || part.description)}`}
                className="grid grid-cols-[2.75rem_minmax(0,1fr)_auto] items-center gap-3 px-4 py-1.5 hover:bg-(--c-surface-2)"
              >
                <PartThumb src={photoOf({ id: part.id, code: part.code })} />
                <span className="min-w-0 text-pretty">
                  {part.code ? <span className="font-semibold">{part.code} </span> : null}
                  {part.description}
                </span>
                <span className="whitespace-nowrap text-right tabular-nums">
                  <span className={`font-semibold ${stock <= 0 ? "text-(--c-red)" : ""}`}>{stock}</span>
                  <span className="text-(--c-muted)"> din minim {part.min_stock}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
