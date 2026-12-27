import Link from "next/link";
import { Suspense } from "react";
import { AdminDeleteButton, WarehouseDialog } from "@/app/admin/admin-dialogs";
import { deleteWarehouseAction } from "@/app/admin/actions";
import { getCatalogAdminData, type CatalogAdminData } from "@/lib/admin/queries";
import { crmInventoryHref } from "@/lib/crm/urls";
import { canWriteCatalog } from "@/lib/roles";
import { CrmHeader } from "../_components/section-header";
import { requireCrmSection } from "../_components/guard";
import { ShareBlocks } from "../_components/share-blocks";
import { BandFigure, EmptyState, StatusBadge, TableCell, TableHead, WorkspaceSkeleton } from "../_components/ui";
import { countOf, formatDate, formatMoney, formatNumber } from "../_components/format";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function WarehousesPage() {
  const appUser = await requireCrmSection("depozite");
  const canModify = canWriteCatalog(appUser.role);
  const dataPromise = getCatalogAdminData("depozite");

  return (
    <>
      <CrmHeader
        section="depozite"
        role={appUser.role}
        shelves
        hero={
          <Suspense fallback={<div aria-hidden="true" className="skeleton-pulse mt-4 h-36 rounded-[0.375rem] bg-(--c-surface)" />}>
            <ShelvesBand dataPromise={dataPromise} />
          </Suspense>
        }
      >
        {canModify ? <WarehouseDialog triggerLabel="Adaugă depozit" /> : null}
      </CrmHeader>
      <Suspense fallback={<WorkspaceSkeleton rows={4} />}>
        <Loader dataPromise={dataPromise} canModify={canModify} />
      </Suspense>
    </>
  );
}

const piecesOf = (count: number) => countOf(count, "1 bucată", "bucăți");

/** Unde stă marfa: fiecare depozit, lat cât bucățile de pe rafturile lui. */
async function ShelvesBand({ dataPromise }: { dataPromise: Promise<CatalogAdminData> }) {
  const { warehouses, shelves } = await dataPromise;
  const rows = Object.values(shelves);
  const pieces = rows.reduce((sum, row) => sum + row.pieces, 0);
  const unpriced = rows.reduce((sum, row) => sum + row.unpriced, 0);
  return (
    <div className="mt-4">
      <BandFigure
        label="Pe rafturi acum"
        value={piecesOf(pieces)}
        note={`${formatMoney(rows.reduce((sum, row) => sum + row.valueLei, 0))} lei la prețul de vânzare${unpriced > 0 ? `, fără ${piecesOf(unpriced)} care n-au preț` : ""}`}
      />
      <ShareBlocks
        label="Bucăți pe depozite"
        blocks={warehouses.map((warehouse) => ({
          key: warehouse.id,
          name: warehouse.name,
          value: formatNumber(shelves[warehouse.id]?.pieces ?? 0),
          amount: shelves[warehouse.id]?.pieces ?? 0,
          href: crmInventoryHref({ wh: warehouse.id }),
        }))}
      />
    </div>
  );
}

async function Loader({
  dataPromise,
  canModify,
}: {
  dataPromise: Promise<CatalogAdminData>;
  canModify: boolean;
}) {
  const { warehouses, shelves, lastInventory } = await dataPromise;

  return (
    <section className="motion-page p-4 lg:px-6">
      <div className="overflow-hidden crm-card">
        {warehouses.length === 0 ? (
          <EmptyState title="Niciun depozit" part="p14971-1">
            Adaugă locul în care ții marfa. Recepțiile, vânzările și transferurile se fac mereu dintr-un depozit.
          </EmptyState>
        ) : (
          <table className="crm-table-cards crm-quiet w-full text-left text-sm">
            <thead className="border-b border-(--c-line) bg-(--c-surface-2) max-lg:hidden">
              <tr>
                <TableHead>Depozit</TableHead>
                <TableHead align="right">Poziții</TableHead>
                <TableHead align="right">Bucăți</TableHead>
                <TableHead align="right">La prețul de vânzare</TableHead>
                <TableHead>Ultimul inventar</TableHead>
                {canModify ? <TableHead align="right">Acțiuni</TableHead> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-(--c-line-2)">
              {warehouses.map((warehouse) => {
                const shelf = shelves[warehouse.id];
                const counted = lastInventory[warehouse.id];
                return (
                  <tr key={warehouse.id}>
                    <TableCell className="cell-doc">
                      <Link href={crmInventoryHref({ wh: warehouse.id })} className="text-base font-semibold underline-offset-4 hover:underline">
                        {warehouse.name}
                      </Link>
                      {warehouse.isDefault ? <span className="ml-2 inline-block"><StatusBadge tone="blue">Implicit</StatusBadge></span> : null}
                      {warehouse.active ? null : <span className="ml-2 inline-block"><StatusBadge tone="gray">Inactiv</StatusBadge></span>}
                    </TableCell>
                    <TableCell align="right" className="cell-body tabular-nums max-lg:text-left">
                      {formatNumber(warehouse._count.stocks)}
                      <span className="lg:hidden"> {warehouse._count.stocks === 1 ? "poziție" : "poziții"}, {piecesOf(shelf?.pieces ?? 0)}</span>
                    </TableCell>
                    <TableCell align="right" className="tabular-nums max-lg:hidden">{formatNumber(shelf?.pieces ?? 0)}</TableCell>
                    <TableCell align="right" className="cell-sum tabular-nums">
                      <p className="font-semibold">{formatMoney(shelf?.valueLei ?? 0)} lei</p>
                      {shelf?.unpriced ? <p className="text-xs text-(--c-amber)">{piecesOf(shelf.unpriced)} fără preț</p> : null}
                    </TableCell>
                    <TableCell className="cell-pay text-(--c-muted)">
                      {counted ? <><span className="lg:hidden">Numărat pe </span>{formatDate(counted)}</> : "Nenumărat încă"}
                    </TableCell>
                    {canModify ? (
                      <TableCell align="right" className="cell-acts">
                        <div className="crm-acts flex items-center justify-end gap-1.5">
                          <WarehouseDialog warehouse={{ id: warehouse.id, name: warehouse.name, isDefault: warehouse.isDefault, active: warehouse.active }} triggerKind="row" triggerLabel="Editează" />
                          <AdminDeleteButton action={deleteWarehouseAction} id={warehouse.id} confirmLabel={`depozitul „${warehouse.name}”`} />
                        </div>
                      </TableCell>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
