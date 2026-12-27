import { Suspense } from "react";
import { getOperationsData, type OperationsData } from "@/lib/operations/queries";
import { ReturnDialog, type ReturnableSale } from "@/app/operations/return-dialog";
import { lineDescription } from "@/lib/operations/line-display";
import { daysUntil } from "@/lib/operations/date-input";
import { salePaymentMethodLabel } from "@/lib/operations/sale-payment-method";
import { canWriteCatalog } from "@/lib/roles";
import { CrmHeader } from "../_components/section-header";
import { requireCrmSection } from "../_components/guard";
import { BandFigure, BandParts, BandStats, EmptyState, WorkspaceSkeleton } from "../_components/ui";
import { RecentDocumentsTable, documentTotalLei } from "../_components/documents-table";
import { countOf, formatDate, formatMoney } from "../_components/format";
import { paymentTone } from "../_components/payment-parts";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function returnKey(line: {
  productId: string | null;
  externalCode: string | null;
  externalName: string | null;
}) {
  return line.productId
    ? `prod:${line.productId}`
    : `ext:${line.externalCode ?? ""}:${line.externalName ?? ""}`;
}

function buildReturnableSales(operations: OperationsData): ReturnableSale[] {
  const returnedBySaleAndKey = new Map<string, number>();
  for (const rLine of operations.priorReturnsForArchive) {
    const srcId = rLine.document.sourceDocumentId;
    if (!srcId) continue;
    const key = `${srcId}::${returnKey(rLine)}`;
    returnedBySaleAndKey.set(key, (returnedBySaleAndKey.get(key) ?? 0) + rLine.quantity);
  }

  return operations.salesArchive.flatMap((sale) => {
    const lines = sale.lines
      .map((line) => {
        const returned = returnedBySaleAndKey.get(`${sale.id}::${returnKey(line)}`) ?? 0;
        const remaining = Math.max(0, line.quantity - returned);
        const code = line.product?.externalCode ?? line.externalCode;
        return {
          sourceLineId: line.id,
          productId: line.productId ?? "",
          isExternal: !line.productId,
          label: `${code ? `${code} · ` : ""}${lineDescription(line)}`,
          soldQuantity: line.quantity,
          quantity: remaining,
          unitPriceLei: Number(line.unitPriceEuro ?? 0),
        };
      })
      .filter((line) => line.quantity > 0);

    if (lines.length === 0) return [];

    return [
      {
        id: sale.id,
        number: sale.number,
        dateLabel: formatDate(sale.documentDate),
        warehouseName: sale.warehouse.name,
        partnerName: sale.partner?.name ?? null,
        paymentMethod: sale.paymentMethod,
        lines,
      },
    ];
  });
}

export default async function ReturnsPage() {
  const appUser = await requireCrmSection("retururi");
  const canModify = canWriteCatalog(appUser.role);
  const operationsPromise = getOperationsData("retururi");

  return (
    <>
      <CrmHeader
        section="retururi"
        role={appUser.role}
        hero={
          <Suspense fallback={<div aria-hidden="true" className="skeleton-pulse mt-4 h-36 rounded-[0.375rem] bg-(--c-surface)" />}>
            <ReturnsBand operationsPromise={operationsPromise} />
          </Suspense>
        }
      >
        {canModify ? (
          <Suspense fallback={null}>
            <ReturnsHeaderAction operationsPromise={operationsPromise} />
          </Suspense>
        ) : null}
      </CrmHeader>
      <Suspense fallback={<WorkspaceSkeleton rows={5} />}>
        <Loader operationsPromise={operationsPromise} canModify={canModify} />
      </Suspense>
    </>
  );
}

async function ReturnsHeaderAction({
  operationsPromise,
}: {
  operationsPromise: Promise<OperationsData>;
}) {
  const operations = await operationsPromise;
  return <ReturnDialog sales={buildReturnableSales(operations)} />;
}

/** Cât s-a dat înapoi clienților și cum: bani din sertar, pe card sau prin bancă. */
async function ReturnsBand({ operationsPromise }: { operationsPromise: Promise<OperationsData> }) {
  const { returns, returnsTotalCount, returnsTotalLei } = await operationsPromise;
  const recent = returns.filter((document) => daysUntil(document.documentDate) > -30);
  const sum = (rows: typeof recent) => rows.reduce((total, document) => total + documentTotalLei(document), 0);
  const methods = [...new Set(recent.map((document) => document.paymentMethod))];

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <BandFigure
          label="Dați înapoi clienților în ultimele 30 de zile"
          value={`${formatMoney(sum(recent))} lei`}
          note={recent.length > 0 ? `în ${countOf(recent.length, "un retur", "retururi")}` : "niciun retur"}
        />
        <BandStats
          stats={[
            { label: "De la început", value: countOf(returnsTotalCount, "un retur", "retururi"), hint: `${formatMoney(returnsTotalLei)} lei` },
          ]}
        />
      </div>
      <BandParts
        label="Cum s-au dat banii înapoi"
        parts={methods
          .map((method) => ({ method, lei: sum(recent.filter((document) => document.paymentMethod === method)) }))
          .sort((left, right) => right.lei - left.lei)
          .map(({ method, lei }) => ({
            label: salePaymentMethodLabel(method),
            value: `${formatMoney(lei)} lei`,
            amount: lei,
            tone: paymentTone(method),
          }))}
      />
    </div>
  );
}

async function Loader({
  operationsPromise,
  canModify,
}: {
  operationsPromise: Promise<OperationsData>;
  canModify: boolean;
}) {
  const operations = await operationsPromise;
  return (
    <section className="motion-page grid grid-cols-1 gap-4 p-4 lg:px-6">
      <RecentDocumentsTable
        documents={operations.returns}
        canModify={canModify}
        emptyText={
          <EmptyState title="Niciun retur" part="p45107-1">
            Când un client aduce o piesă înapoi, alegi vânzarea ei și ce se întoarce. Piesa revine pe stoc, iar banii se scad din ziua de azi.
          </EmptyState>
        }
      />
    </section>
  );
}
