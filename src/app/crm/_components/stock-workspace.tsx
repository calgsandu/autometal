import { ArrowRight } from "lucide-react";
import { DocumentDetailsButton } from "@/app/operations/document-details";
import { DocumentRowActions } from "@/app/operations/document-row-actions";
import { StockDocumentDialog, StockTransferDialog } from "@/app/operations/stock-document-dialog";
import { daysUntil, formatDateInputValue } from "@/lib/operations/date-input";
import { lineDescription } from "@/lib/operations/line-display";
import type { OperationsData } from "@/lib/operations/queries";
import { pairTransfers } from "@/lib/operations/transfers";
import { getPhotoOf } from "@/lib/vitrina/photos";
import { documentTotalLei, toDocLines, toDocumentDetails } from "./documents-table";
import { countOf, formatDate, formatDocumentType, formatMoney, formatNumber } from "./format";
import { toSupplierOptions, toWarehouseOptions } from "./operations-options";
import { PartsSheet, type SheetPart } from "./parts-sheet";
import { ShareBlocks } from "./share-blocks";
import { BandFigure, BandStats, EmptyState } from "./ui";

type StockDocument = OperationsData["receipts"][number];
type Trip = ReturnType<typeof pairTransfers<StockDocument>>[number];

/** Butonul „Adaugă recepție/transfer" din bara de sus a secțiunii. */
export async function StockAddButton({
  activeSectionId,
  operationsPromise,
}: {
  activeSectionId: "receptii" | "transferuri";
  operationsPromise: Promise<OperationsData>;
}) {
  const operations = await operationsPromise;
  const warehouses = toWarehouseOptions(operations.warehouses);
  return activeSectionId === "receptii" ? (
    <StockDocumentDialog openFromUrl suppliers={toSupplierOptions(operations.suppliers)} warehouses={warehouses} />
  ) : (
    <StockTransferDialog warehouses={warehouses} />
  );
}

const pieces = (document: StockDocument | null) =>
  document?.lines.reduce((sum, line) => sum + Math.abs(line.quantity), 0) ?? 0;

/**
 * Doar ce s-a mișcat în ultimele 30 de zile. Lista aduce ultimele 50 de documente: dacă
 * toate sunt din luna asta, eticheta spune câte sunt, nu că ar fi luna întreagă.
 */
function lastMonth<T>(rows: T[], dateOf: (row: T) => Date, full: boolean, what: string) {
  const recent = rows.filter((row) => daysUntil(dateOf(row)) > -30);
  return { recent, period: full && recent.length === rows.length ? `în ultimele ${rows.length} ${what}` : "în ultimele 30 de zile" };
}

function tally<T>(rows: T[], keyOf: (row: T) => string, amountOf: (row: T) => number) {
  const totals = new Map<string, number>();
  for (const row of rows) totals.set(keyOf(row), (totals.get(keyOf(row)) ?? 0) + amountOf(row));
  return [...totals].sort((a, b) => b[1] - a[1]);
}

/** Câtă marfă a intrat și de la cine. */
export async function ReceiptsBand({ operationsPromise }: { operationsPromise: Promise<OperationsData> }) {
  const { receipts } = await operationsPromise;
  const { recent, period } = lastMonth(receipts, (receipt) => receipt.documentDate, receipts.length >= 50, "recepții");
  const total = recent.reduce((sum, receipt) => sum + documentTotalLei(receipt), 0);
  const last = receipts[0];

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <BandFigure label={`Marfă primită ${period}`} value={`${formatMoney(total)} lei`} note={countOf(recent.length, "o recepție", "recepții")} />
        <BandStats
          stats={[
            { label: "Bucăți primite", value: formatNumber(recent.reduce((sum, receipt) => sum + pieces(receipt), 0)) },
            { label: "Ultima recepție", value: last ? formatDate(last.documentDate) : "niciuna", hint: last?.partner?.name },
          ]}
        />
      </div>
      <ShareBlocks
        label="De la ce furnizori"
        blocks={tally(recent, (receipt) => receipt.partner?.name ?? "Fără furnizor", documentTotalLei).map(([name, lei]) => ({
          key: name,
          name,
          value: `${formatMoney(lei)} lei`,
          amount: lei,
        }))}
      />
    </div>
  );
}

const routeOf = ({ from, to }: Trip) => [from?.warehouse.name, to?.warehouse.name].filter(Boolean).join(" → ");

/** Câte piese au fost mutate și pe ce drumuri. */
export async function TransfersBand({ operationsPromise }: { operationsPromise: Promise<OperationsData> }) {
  const { transfers } = await operationsPromise;
  const trips = pairTransfers(transfers);
  const moved = (trip: Trip) => pieces(trip.to ?? trip.from);
  const { recent, period } = lastMonth(trips, (trip) => (trip.to ?? trip.from)!.documentDate, transfers.length >= 50, "transferuri");
  const last = trips[0];

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <BandFigure
          label={`Mutate între depozite ${period}`}
          value={countOf(recent.reduce((sum, trip) => sum + moved(trip), 0), "1 bucată", "bucăți")}
          note={`în ${countOf(recent.length, "un transfer", "transferuri")}`}
        />
        {last ? (
          <BandStats stats={[{ label: "Ultimul transfer", value: formatDate((last.to ?? last.from)!.documentDate), hint: routeOf(last) }]} />
        ) : null}
      </div>
      <ShareBlocks
        label="Pe ce drumuri"
        blocks={tally(recent, routeOf, moved).map(([name, amount]) => ({ key: name, name, value: countOf(amount, "1 bucată", "bucăți"), amount }))}
      />
    </div>
  );
}

const toPart = (line: StockDocument["lines"][number]): SheetPart => ({
  key: line.id,
  product: line.product,
  code: line.product?.externalCode ?? line.externalCode,
  name: lineDescription(line),
  quantity: Math.abs(line.quantity),
});

const subtitle = (document: StockDocument, bits: (string | null)[]) =>
  [bits.filter(Boolean).join(", "), document.notes].filter(Boolean).join(". ");

export async function StockWorkspace({
  activeSectionId,
  canModify,
  operations,
}: {
  activeSectionId: "receptii" | "transferuri";
  canModify: boolean;
  operations: OperationsData;
}) {
  const photoOf = await getPhotoOf();
  const isReceipts = activeSectionId === "receptii";
  const suppliers = toSupplierOptions(operations.suppliers);
  const warehouses = toWarehouseOptions(operations.warehouses);
  const actions = (document: StockDocument) => (
    <>
      <DocumentDetailsButton details={toDocumentDetails(document, canModify, photoOf)} />
      {canModify ? (
        <DocumentRowActions
          id={document.id}
          title={`${formatDocumentType(document)} #${document.number}`}
          documentDate={formatDateInputValue(document.documentDate)}
          documentType={document.type}
          notes={document.notes ?? ""}
          partnerId={document.partner?.id ?? ""}
          partnerName={document.partner?.name ?? ""}
          suppliers={suppliers}
          warehouses={warehouses}
          warehouseId={document.warehouseId}
          lines={toDocLines(document)}
          isTransfer={Boolean(document.transferGroupId)}
        />
      ) : null}
    </>
  );

  return (
    <section className="motion-page grid grid-cols-1 gap-3 p-4 lg:px-6">
      {isReceipts
        ? operations.receipts.map((receipt) => (
            <PartsSheet
              key={receipt.id}
              title={receipt.partner?.name ?? "Fără furnizor"}
              subtitle={subtitle(receipt, [
                `Recepția #${receipt.number}`,
                formatDate(receipt.documentDate),
                `în ${receipt.warehouse.name}`,
                receipt.externalNumber ? `factura ${receipt.externalNumber}` : null,
              ])}
              amount={`${formatMoney(documentTotalLei(receipt))} lei`}
              hint={countOf(pieces(receipt), "1 bucată", "bucăți")}
              actions={actions(receipt)}
              parts={receipt.lines.map((line) => ({
                ...toPart(line),
                side:
                  line.unitCostLei != null ? (
                    <span className="shrink-0 whitespace-nowrap text-xs tabular-nums text-(--c-muted)">{formatMoney(line.unitCostLei)} lei</span>
                  ) : null,
              }))}
              photoOf={photoOf}
            />
          ))
        : pairTransfers(operations.transfers).map(({ key, from, to }) => {
            const document = (to ?? from)!;
            return (
              <PartsSheet
                key={key}
                title={
                  from && to ? (
                    <span className="flex flex-wrap items-center gap-x-2.5">
                      {from.warehouse.name}
                      <ArrowRight className="size-4 text-(--c-accent)" aria-label="spre" />
                      {to.warehouse.name}
                    </span>
                  ) : (
                    `Ajustare în ${document.warehouse.name}`
                  )
                }
                subtitle={subtitle(document, [`${formatDocumentType(document)} #${document.number}`, formatDate(document.documentDate)])}
                amount={countOf(pieces(document), "1 bucată", "bucăți")}
                actions={actions(document)}
                parts={document.lines.map(toPart)}
                photoOf={photoOf}
              />
            );
          })}
      {(isReceipts ? operations.receipts : operations.transfers).length === 0 ? (
        <div className="crm-card">
          {isReceipts ? (
            <EmptyState title="Nicio recepție încă" part="p23536-1">
              Când vine marfa de la furnizor, o treci aici cu prețul de cumpărare. Stocul crește singur, iar costul pieselor se actualizează.
            </EmptyState>
          ) : (
            <EmptyState title="Niciun transfer încă" part="p41703-1">
              Când duci piese dintr-un depozit în altul, scrii aici drumul lor. Stocul scade într-o parte și crește în cealaltă.
            </EmptyState>
          )}
        </div>
      ) : null}
    </section>
  );
}
