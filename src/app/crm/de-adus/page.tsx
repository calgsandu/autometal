import Link from "next/link";
import { Suspense } from "react";
import { getOperationsData, getRestockTransferPrefill, type OperationsData } from "@/lib/operations/queries";
import { restockRoute, type RestockTransferPrefill } from "@/lib/operations/restock";
import { StockTransferDialog } from "@/app/operations/stock-document-dialog";
import { RestockCheckbox } from "@/app/operations/restock-checkbox";
import { getPhotoOf } from "@/lib/vitrina/photos";
import { canWriteCatalog } from "@/lib/roles";
import { CrmHeader } from "../_components/section-header";
import { requireCrmSection } from "../_components/guard";
import { PartsSheet } from "../_components/parts-sheet";
import { BandFigure, BandParts, BandStats, EmptyState, WorkspaceSkeleton, smallButtonCls, type PartTone } from "../_components/ui";
import { toWarehouseOptions } from "../_components/operations-options";
import { countOf, formatDate, formatNumber } from "../_components/format";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Board = { operations: OperationsData; prefill: RestockTransferPrefill | null };

async function getBoard(): Promise<Board> {
  const operations = await getOperationsData("de-adus");
  return { operations, prefill: await getRestockTransferPrefill(operations) };
}

/** Rafturile pe la care se trece, cu numele depozitului; piesele care nu mai sunt nicăieri, la urmă. */
function routeOf({ operations, prefill }: Board) {
  const sources = operations.warehouses.filter((warehouse) => warehouse.id !== prefill?.destinationWarehouseId);
  return restockRoute(operations.restockPending, prefill?.stocks ?? [], sources.map((warehouse) => warehouse.id)).map((stop) => ({
    ...stop,
    name: sources.find((warehouse) => warehouse.id === stop.warehouseId)?.name ?? null,
    pieces: stop.lines.reduce((sum, { line }) => sum + line.quantity, 0),
  }));
}

export default async function RestockPage() {
  const appUser = await requireCrmSection("de-adus");
  const canModify = canWriteCatalog(appUser.role);
  const boardPromise = getBoard();

  return (
    <>
      <CrmHeader
        section="de-adus"
        role={appUser.role}
        shelves
        hero={
          <Suspense fallback={<div aria-hidden="true" className="skeleton-pulse mt-4 h-28 rounded-[0.375rem] bg-(--c-surface)" />}>
            <RestockBand boardPromise={boardPromise} />
          </Suspense>
        }
      >
        {canModify ? (
          <Suspense fallback={null}>
            <RestockHeaderAction boardPromise={boardPromise} />
          </Suspense>
        ) : null}
      </CrmHeader>
      <Suspense fallback={<WorkspaceSkeleton rows={5} />}>
        <RestockWorkspace boardPromise={boardPromise} canModify={canModify} />
      </Suspense>
    </>
  );
}

async function RestockHeaderAction({ boardPromise }: { boardPromise: Promise<Board> }) {
  const { operations, prefill } = await boardPromise;
  if (operations.restockPending.length === 0) return null;
  return <StockTransferDialog warehouses={toWarehouseOptions(operations.warehouses)} prefill={prefill ?? undefined} />;
}

const TONES: PartTone[] = ["blue", "lilac", "green", "yellow"];

/** Cât e de cărat la tejghea și din ce depozite. */
async function RestockBand({ boardPromise }: { boardPromise: Promise<Board> }) {
  const board = await boardPromise;
  const { restockPending, restockDeliveredToday, restockUnavailable } = board.operations;
  const pieces = restockPending.reduce((sum, line) => sum + line.quantity, 0);

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <BandFigure
          label="De adus la tejghea"
          value={countOf(pieces, "1 bucată", "bucăți")}
          note={pieces > 0 ? `${countOf(restockPending.length, "o piesă", "piese")} din catalog` : "raftul e plin"}
        />
        <BandStats
          stats={[
            { label: "Aduse azi", value: formatNumber(restockDeliveredToday.length) },
            { label: "Nu mai sunt", value: <Link className="underline-offset-4 hover:underline" href="/crm/fara-stoc">{formatNumber(restockUnavailable.length)}</Link> },
          ]}
        />
      </div>
      <BandParts
        label="De unde se aduc"
        parts={routeOf(board).map((stop, index) => ({
          label: stop.name ? `Din ${stop.name}` : "Nicăieri pe stoc",
          value: formatNumber(stop.pieces),
          amount: stop.pieces,
          tone: stop.name ? TONES[index % TONES.length] : "gray",
        }))}
      />
    </div>
  );
}

async function RestockWorkspace({ canModify, boardPromise }: { canModify: boolean; boardPromise: Promise<Board> }) {
  const [board, photoOf] = await Promise.all([boardPromise, getPhotoOf()]);

  return (
    <section className="motion-page grid grid-cols-1 gap-3 p-4 lg:px-6">
      {board.operations.restockPending.length === 0 ? (
        <div className="crm-card">
          <EmptyState title="Raftul din 110A e plin" part="p14913-0">
            Când se vinde o piesă de la tejghea și acolo nu mai rămâne niciuna, apare aici singură, cu depozitul din care o iei.
          </EmptyState>
        </div>
      ) : (
        <p className="max-w-[75ch] text-pretty text-sm text-(--c-muted)">
          „Adu în 110A” face transferul și mută stocul pentru toată lista. „Adus” doar scoate piesa de aici, fără să miște stocul.
        </p>
      )}
      {routeOf(board).map((stop) => (
        <PartsSheet
          key={stop.warehouseId ?? "nicaieri"}
          title={stop.name ? `Din ${stop.name}` : "Nu mai sunt în niciun depozit"}
          subtitle={stop.name ? null : "Comandă-le la furnizor, apoi scoate-le de aici cu „Nu mai este”."}
          amount={countOf(stop.pieces, "1 bucată", "bucăți")}
          actions={stop.name ? null : <Link href="/crm/de-comandat" className={smallButtonCls}>De comandat</Link>}
          column="36rem"
          shown={Infinity}
          photoOf={photoOf}
          parts={stop.lines.map(({ line, onShelf }) => ({
            key: line.productId,
            product: { ...line.product, id: line.productId },
            quantity: line.quantity,
            note: `${stop.name ? `pe raft ${onShelf}, ` : ""}cerută pe ${formatDate(line.oldestRequestedAt)}${line.taskCount > 1 ? `, de ${line.taskCount} ori` : ""}`,
            side: canModify ? (
              <div className="flex gap-1.5">
                <RestockCheckbox kind="delivered" label="Adus" productId={line.productId} warehouseId={line.warehouseId} />
                <RestockCheckbox kind="unavailable" label="Nu mai este" productId={line.productId} warehouseId={line.warehouseId} />
              </div>
            ) : null,
          }))}
        />
      ))}
    </section>
  );
}
