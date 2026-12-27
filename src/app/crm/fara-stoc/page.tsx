import Link from "next/link";
import { Suspense } from "react";
import { getOperationsData, type OperationsData } from "@/lib/operations/queries";
import { RestockCheckbox } from "@/app/operations/restock-checkbox";
import { getPhotoOf } from "@/lib/vitrina/photos";
import { canWriteCatalog } from "@/lib/roles";
import { CrmHeader } from "../_components/section-header";
import { requireCrmSection } from "../_components/guard";
import { PartsSheet } from "../_components/parts-sheet";
import { BandFigure, BandStats, EmptyState, WorkspaceSkeleton, smallButtonCls } from "../_components/ui";
import { countOf, formatDate, formatNumber } from "../_components/format";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function UnavailableRestockPage() {
  const appUser = await requireCrmSection("fara-stoc");
  const operationsPromise = getOperationsData("fara-stoc");

  return (
    <>
      <CrmHeader
        section="fara-stoc"
        role={appUser.role}
        shelves
        hero={
          <Suspense fallback={<div aria-hidden="true" className="skeleton-pulse mt-4 h-20 rounded-[0.375rem] bg-(--c-surface)" />}>
            <UnavailableBand operationsPromise={operationsPromise} />
          </Suspense>
        }
      />
      <Suspense fallback={<WorkspaceSkeleton rows={5} />}>
        <Loader canModify={canWriteCatalog(appUser.role)} operationsPromise={operationsPromise} />
      </Suspense>
    </>
  );
}

async function UnavailableBand({ operationsPromise }: { operationsPromise: Promise<OperationsData> }) {
  const { restockUnavailable: lines } = await operationsPromise;
  return (
    <div className="mt-4 flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
      <BandFigure
        label="Cerute la tejghea și negăsite în depozite"
        value={lines.length > 0 ? countOf(lines.length, "1 piesă", "piese") : "Nicio piesă"}
      />
      {lines.length > 0 ? (
        <BandStats stats={[{ label: "Bucăți lipsă", value: formatNumber(lines.reduce((sum, line) => sum + line.quantity, 0)) }]} />
      ) : null}
    </div>
  );
}

async function Loader({
  canModify,
  operationsPromise,
}: {
  canModify: boolean;
  operationsPromise: Promise<OperationsData>;
}) {
  const [{ restockUnavailable: lines }, photoOf] = await Promise.all([operationsPromise, getPhotoOf()]);
  const toOrder = <Link href="/crm/de-comandat" className={smallButtonCls}>Vezi ce e de comandat</Link>;

  return (
    <section className="motion-page grid grid-cols-1 gap-3 p-4 lg:px-6">
      {lines.length === 0 ? (
        <div className="crm-card">
          <EmptyState title="Nimic marcat ca lipsă" part="p13735-1z" action={toOrder}>
            Când o piesă din „De adus în 110A” nu se mai găsește în niciun depozit, o treci aici cu „Nu mai este”. Așa știi ce au cerut clienții când raftul era gol.
          </EmptyState>
        </div>
      ) : (
        <PartsSheet
          title="Negăsite în depozite"
          subtitle="Dacă apare piesa, o trimiți înapoi în lista de adus."
          actions={toOrder}
          column="36rem"
          photoOf={photoOf}
          parts={lines.map((line) => ({
            key: line.productId,
            product: { ...line.product, id: line.productId },
            quantity: line.quantity,
            note: `cerută ultima dată pe ${formatDate(line.latestRequestedAt)}`,
            // „Nu mai este" era o ușă cu un singur sens.
            side: canModify ? (
              <RestockCheckbox kind="pending" label="Readu în lista de adus" productId={line.productId} warehouseId={line.warehouseId} />
            ) : null,
          }))}
        />
      )}
    </section>
  );
}
