import { Suspense } from "react";
import { Coins, Undo2 } from "lucide-react";
import { getOperationsData, type OperationsData } from "@/lib/operations/queries";
import { ReturnDialog, type ReturnableSale } from "@/app/operations/return-dialog";
import { DocumentDetailsButton } from "@/app/operations/document-details";
import { DocumentRowActions } from "@/app/operations/document-row-actions";
import { SalePaymentMethodBadge } from "@/app/operations/sale-payment-method-control";
import { lineDescription } from "@/lib/operations/line-display";
import { formatDateInputValue } from "@/lib/operations/date-input";
import { canWriteCatalog } from "@/lib/roles";
import { CrmHeader } from "../_components/section-header";
import { requireCrmSection } from "../_components/guard";
import { DailyMetric, TableCell, TableHead, VehicleSubline, WorkspaceSkeleton } from "../_components/ui";
import { documentTotalLei, toDocLines, toDocumentDetails } from "../_components/documents-table";
import { formatDate, formatMoney, formatNumber } from "../_components/format";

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
      <CrmHeader section="retururi" role={appUser.role}>
        {canModify ? (
          <Suspense fallback={null}>
            <ReturnsHeaderAction operationsPromise={operationsPromise} />
          </Suspense>
        ) : null}
      </CrmHeader>
      <Suspense fallback={<WorkspaceSkeleton cards={2} rows={5} />}>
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

async function Loader({
  operationsPromise,
  canModify,
}: {
  operationsPromise: Promise<OperationsData>;
  canModify: boolean;
}) {
  const operations = await operationsPromise;
  return <ReturnsWorkspace canModify={canModify} operations={operations} />;
}

function ReturnsWorkspace({
  canModify,
  operations,
}: {
  canModify: boolean;
  operations: OperationsData;
}) {
  return (
    <section className="motion-page grid grid-cols-1 gap-4 p-4 lg:px-6 lg:py-3">
      <div className="stat-strip grid sm:grid-cols-2">
        <DailyMetric
          icon={Undo2}
          label="Retururi înregistrate (total)"
          value={formatNumber(operations.returnsTotalCount)}
        />
        <DailyMetric
          icon={Coins}
          label="Valoare returnată (total)"
          value={`${formatMoney(operations.returnsTotalLei)} lei`}
        />
      </div>
      <div className="overflow-hidden crm-card">
        <div className="overflow-x-auto">
          <table className="crm-table w-full border-collapse text-left text-sm lg:min-w-[880px]">
            <thead className="border-b border-(--c-line) bg-(--c-surface-2)">
              <tr>
                <TableHead>Document</TableHead>
                <TableHead secondary>Client / Depozit</TableHead>
                <TableHead>Produse</TableHead>
                <TableHead align="center" secondary>Restituire</TableHead>
                <TableHead align="right">Total</TableHead>
                <TableHead align="right">
                  <span className="sr-only">Acțiuni</span>
                </TableHead>
              </tr>
            </thead>
            <tbody>
              {operations.returns.length > 0 ? (
                operations.returns.map((document) => (
                  <tr
                    key={document.id}
                    className="motion-table-row border-t border-(--c-line-2) hover:bg-(--c-surface-2)"
                  >
                    <TableCell className="whitespace-nowrap">
                      <span className="block font-semibold">Retur #{document.number}</span>
                      <span className="block text-xs text-(--c-muted)">
                        {formatDate(document.documentDate)}
                      </span>
                      {document.partner?.name ? (
                        <span className="mt-0.5 block text-xs font-medium text-(--c-ink-2) lg:hidden">
                          {document.partner.name}
                        </span>
                      ) : null}
                      {document.notes ? (
                        <p className="mt-0.5 max-w-56 truncate text-xs font-normal text-(--c-muted)">
                          {document.notes}
                        </p>
                      ) : null}
                    </TableCell>
                    <TableCell secondary>
                      <span className="block font-medium text-(--c-ink)">
                        {document.partner?.name ?? "Consumator final"}
                      </span>
                      <span className="block text-xs text-(--c-muted)">
                        {document.warehouse.name}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="grid gap-1">
                        {document.lines.map((line) => (
                          <span key={line.id}>
                            {(line.product?.externalCode ?? line.externalCode) ? (
                              <span className="mr-1.5 font-semibold text-(--c-ink)">
                                {line.product?.externalCode ?? line.externalCode}
                              </span>
                            ) : null}
                            {lineDescription(line)}
                            {!line.product ? (
                              <span className="ml-1.5 rounded bg-(--c-accent-soft) px-1 text-xs font-semibold text-(--c-accent-strong)">
                                extern
                              </span>
                            ) : null}
                            <span className="tabular-nums text-(--c-muted)"> x{line.quantity}</span>
                            <VehicleSubline product={line.product} />
                          </span>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell align="center" secondary>
                      <SalePaymentMethodBadge value={document.paymentMethod} />
                    </TableCell>
                    <TableCell align="right" className="whitespace-nowrap tabular-nums font-semibold">
                      {formatMoney(documentTotalLei(document))} lei
                      <span className="block text-xs font-normal text-(--c-muted)">
                        {formatNumber(document.lines.reduce((sum, line) => sum + line.quantity, 0))} buc.
                      </span>
                    </TableCell>
                    <TableCell align="right">
                      <div className="flex justify-end gap-1.5">
                        <DocumentDetailsButton details={toDocumentDetails(document, canModify)} />
                        {canModify ? (
                          <DocumentRowActions
                            id={document.id}
                            title={`Retur #${document.number}`}
                            documentDate={formatDateInputValue(document.documentDate)}
                            documentType={document.type}
                            notes={document.notes ?? ""}
                            partnerId={document.partner?.id ?? ""}
                            partnerName={document.partner?.name ?? ""}
                            lines={toDocLines(document)}
                          />
                        ) : null}
                      </div>
                    </TableCell>
                  </tr>
                ))
              ) : (
                <tr>
                  <td className="px-3 py-10 text-center text-(--c-muted)" colSpan={6}>
                    Nu există retururi încă.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
