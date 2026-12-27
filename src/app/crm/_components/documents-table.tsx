import type { ReactNode } from "react";
import { ArrowDown, ArrowUp, Download, FileText } from "lucide-react";
import { brandLogoSrc } from "@/app/components/brand-logo";
import { productLineLabel, type ProductLineInfo } from "@/lib/catalog/product-line-label";
import { COMPANY } from "@/lib/company";
import { formatDateInputValue } from "@/lib/operations/date-input";
import type { OperationsData } from "@/lib/operations/queries";
import type { SalePaymentMethodStatus } from "@/lib/operations/sale-payment-method";
import { SalePaymentMethodBadge, SalePaymentMethodControl } from "@/app/operations/sale-payment-method-control";
import { DocumentDetailsButton, type DocumentDetailsValue } from "@/app/operations/document-details";
import { DocumentRowActions } from "@/app/operations/document-row-actions";
import { lineDescription } from "@/lib/operations/line-display";
import { documentTime } from "@/lib/reports/day-close";
import { getPhotoOf, type PhotoOf } from "@/lib/vitrina/photos";
import type { SupplierOption, WarehouseOption } from "@/app/operations/stock-document-dialog";
import { PartCell, vehicleNames } from "./part-cell";
import { EmptyState, TableCell, TableHead } from "./ui";
import { dateTimeFormat, formatDate, formatDocumentType, formatMoney, formatNumber } from "./format";

type DocumentLine = OperationsData["receipts"][number]["lines"][number];

/**
 * Piesele unui document. Prețul bucății apare doar unde spune ceva în plus față de
 * total: mai multe piese sau un preț schimbat față de cel din catalog.
 */
function DocumentLines({ lines, isSale, photoOf }: { lines: DocumentLine[]; isSale: boolean; photoOf: PhotoOf }) {
  const single = lines.length === 1 && Math.abs(lines[0].quantity) === 1;
  return (
    <div className="grid gap-2">
      {lines.map((line) => {
        const sold = isSale && line.unitPriceEuro != null ? Number(line.unitPriceEuro) : null;
        const list = line.product?.salePriceLei != null ? Number(line.product.salePriceLei) : null;
        const diff = sold != null && list != null ? sold - list : 0;
        return (
          <div key={line.id} className="flex items-center justify-between gap-4">
            <PartCell
              product={line.product}
              photoOf={photoOf}
              code={line.product?.externalCode ?? line.externalCode}
              name={lineDescription(line)}
              quantity={line.quantity}
              note={line.product?.type?.name}
            />
            {sold != null && (!single || diff !== 0) ? (
              <span className="shrink-0 whitespace-nowrap text-right text-xs text-(--c-muted)">
                {formatMoney(sold)} lei
                {diff !== 0 ? (
                  <span
                    className={`block font-semibold ${diff < 0 ? "text-(--c-red)" : "text-(--c-accent-strong)"}`}
                    title={`Preț catalog: ${formatMoney(list)} lei`}
                  >
                    {diff < 0 ? <ArrowDown aria-hidden="true" className="inline size-3" /> : <ArrowUp aria-hidden="true" className="inline size-3" />}
                    {formatMoney(Math.abs(diff))} {diff < 0 ? "sub" : "peste"} raft
                  </span>
                ) : null}
              </span>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

export function documentTotalLei(doc: {
  totalLei: { toString(): string } | null;
  totalEuro: { toString(): string } | null;
  lines: { quantity: number; unitCostLei: { toString(): string } | null; unitPriceEuro: { toString(): string } | null }[];
}): number {
  if (doc.totalLei != null) return Number(doc.totalLei);
  if (doc.totalEuro != null) return Number(doc.totalEuro);
  return doc.lines.reduce(
    (sum, l) => sum + l.quantity * Number(l.unitCostLei ?? l.unitPriceEuro ?? 0),
    0,
  );
}

export function toDocLines(doc: {
  type: string;
  lines: {
    productId: string | null;
    externalName: string | null;
    externalCode: string | null;
    externalSupplierId: string | null;
    quantity: number;
    unitPriceEuro: { toString(): string } | null;
    unitCostLei: { toString(): string } | null;
    product: ProductLineInfo | null;
  }[];
}) {
  const usesSalePrice = doc.type === "SALE" || doc.type === "RETURN";
  return doc.lines.map((l) => {
    const price = usesSalePrice ? l.unitPriceEuro : l.unitCostLei;
    return {
      productId: l.productId ?? "",
      // Aceeași etichetă ca la căutarea din dialogul de creare: cod, mașină, tip, denumire.
      label: l.product
        ? productLineLabel(l.product)
        : `${l.externalCode ? `${l.externalCode} ` : ""}${l.externalName ?? "Piesă externă"}`,
      quantity: String(l.quantity),
      price: price != null ? String(price) : "",
      externalName: l.externalName ?? "",
      externalCode: l.externalCode ?? "",
      externalSupplierId: l.externalSupplierId ?? "",
      // Pe linii externe unitCostLei = costul de achiziție.
      externalCost: !l.productId && l.unitCostLei != null ? String(l.unitCostLei) : "",
    };
  });
}

export function toDocumentDetails(
  doc: {
    id: string;
    type: string;
    number: number;
    documentDate: Date;
    createdAt: Date;
    updatedAt: Date;
    notes: string | null;
    paymentMethod: SalePaymentMethodStatus;
    externalNumber: string | null;
    discountPercent: { toString(): string } | null;
    totalLei: { toString(): string } | null;
    totalEuro: { toString(): string } | null;
    warehouse: { name: string };
    partner: { name: string; phone: string | null } | null;
    lines: {
      id: string;
      productId: string | null;
      externalName: string | null;
      externalCode: string | null;
      quantity: number;
      unitPriceEuro: { toString(): string } | null;
      unitCostLei: { toString(): string } | null;
      product: {
        description: string;
        externalCode: string | null;
        fitment: {
          yearStart: number | null;
          yearEnd: number | null;
          yearOpenEnded: boolean;
          carModel: { name: string; brand: { name: string } };
        };
      } | null;
    }[];
  },
  canExport: boolean,
  photoOf: PhotoOf,
): DocumentDetailsValue {
  const usesSalePrice = doc.type === "SALE" || doc.type === "RETURN";
  return {
    id: doc.id,
    title: `${formatDocumentType(doc)} #${doc.number}`,
    date: formatDate(doc.documentDate),
    warehouse: doc.warehouse.name,
    partnerLabel: usesSalePrice ? "Client" : "Furnizor",
    partner: doc.partner?.name ?? null,
    partnerPhone: doc.partner?.phone ?? null,
    notes: doc.notes,
    createdAt: dateTimeFormat.format(doc.createdAt),
    updatedAt: dateTimeFormat.format(doc.updatedAt),
    movesMoney: doc.type !== "ADJUSTMENT",
    totalLei: documentTotalLei(doc),
    isSale: doc.type === "SALE",
    paymentMethod: doc.paymentMethod,
    externalNumber: doc.externalNumber,
    discountPercent: doc.discountPercent == null ? null : Number(doc.discountPercent),
    lines: doc.lines.map((line) => {
      const price = usesSalePrice ? line.unitPriceEuro : line.unitCostLei;
      return {
        id: line.id,
        code: line.product?.externalCode ?? line.externalCode ?? (line.product ? null : "extern"),
        description: lineDescription(line),
        vehicle: line.product ? vehicleNames(line.product).join(", ") || null : null,
        photo: line.product ? photoOf({ id: line.productId ?? undefined, code: line.product.externalCode }) : null,
        logo: line.product?.fitment ? brandLogoSrc(line.product.fitment.carModel.brand.name) : null,
        quantity: line.quantity,
        price: price != null ? Number(price) : null,
      };
    }),
    canExport,
    showVat: COMPANY.vatPayer,
  };
}

/**
 * Export „Registrul vânzărilor" (PDF/Excel) pe un interval de date. Se folosește
 * rar, deci stă strâns într-un buton; panoul cu intervalul se deschide la click
 * (`<details>`, fără JavaScript) în loc să ocupe jumătate din bara vânzărilor.
 */
export function SalesRegisterExport() {
  const today = formatDateInputValue(new Date());
  const firstOfMonth = `${today.slice(0, 7)}-01`;
  const inputCls =
    "h-9 rounded-md border border-(--c-line-strong) bg-(--c-surface) px-2 text-sm text-(--c-ink)";
  const buttonCls =
    "button-secondary inline-flex h-9 items-center gap-1.5 border border-(--c-line) bg-(--c-surface) px-3 text-sm font-medium text-(--c-ink) hover:bg-(--c-hover)";

  return (
    <details className="group relative">
      <summary className="button-secondary inline-flex h-9 cursor-pointer list-none items-center gap-1.5 border border-(--c-line) bg-(--c-surface) px-3 text-sm font-medium text-(--c-ink) hover:bg-(--c-hover) [&::-webkit-details-marker]:hidden">
        <FileText className="size-4" aria-hidden="true" />
        Registru vânzări
      </summary>
      <form
        action="/api/export/sales-register"
        method="get"
        target="_blank"
        className="crm-paper motion-popover absolute right-0 z-30 mt-1.5 grid w-max gap-2 rounded-lg border border-(--c-line) bg-(--c-surface) p-3 shadow-lg max-sm:right-auto max-sm:left-0"
      >
        <div className="flex items-center gap-2">
          <input className={inputCls} type="date" name="from" defaultValue={firstOfMonth} aria-label="De la" />
          <span className="text-sm text-(--c-muted)">până la</span>
          <input className={inputCls} type="date" name="to" defaultValue={today} aria-label="Până la" />
        </div>
        <div className="flex justify-end gap-2">
          <button className={buttonCls} type="submit" name="format" value="pdf">
            <FileText className="size-3.5" aria-hidden="true" /> PDF
          </button>
          <button className={buttonCls} type="submit" name="format" value="xlsx">
            <Download className="size-3.5" aria-hidden="true" /> Excel
          </button>
        </div>
      </form>
    </details>
  );
}


export async function RecentDocumentsTable({
  documents,
  canModify = false,
  suppliers = [],
  warehouses = [],
  emptyText = "Nu există documente încă.",
  sameDay = false,
}: {
  documents: OperationsData["receipts"];
  canModify?: boolean;
  suppliers?: SupplierOption[];
  warehouses?: WarehouseOption[];
  /** Un text sau un `EmptyState` cu butonul de unde se începe. */
  emptyText?: ReactNode;
  /** Toate din aceeași zi, scrisă deja sus: rândul arată ora, nu data. */
  sameDay?: boolean;
}) {
  // La vânzări coloana spune cum s-a plătit, la retururi cum s-au dat banii înapoi.
  const isReturns = documents.every((document) => document.type === "RETURN");
  // Zi goală: doar mesajul, fără un antet de tabel deasupra lui.
  if (documents.length === 0) {
    return <div className="crm-card">{typeof emptyText === "string" ? <EmptyState title={emptyText} /> : emptyText}</div>;
  }
  const photoOf = await getPhotoOf();
  return (
    <div className="overflow-hidden crm-card">
      {/* Pe telefon fiecare document e o fișă: sus documentul și butoanele, dedesubt piesele. */}
      <table className="crm-table crm-table-cards w-full border-collapse text-left text-sm">
        <thead className="border-b border-(--c-line) bg-(--c-surface-2) max-lg:hidden">
          <tr>
            <TableHead className="lg:min-w-44">Document</TableHead>
            <TableHead className="lg:w-full">Piese</TableHead>
            <TableHead>{isReturns ? "Restituire" : <>Plată</>}</TableHead>
            <TableHead align="right" className="lg:min-w-28">Total</TableHead>
            <TableHead align="right" className="lg:min-w-40">
              <span className="sr-only">Acțiuni</span>
            </TableHead>
          </tr>
        </thead>
        <tbody>
          {documents.map((document) => {
            const docTotal = documentTotalLei(document);
            const totalUnits = document.lines.reduce((sum, line) => sum + Math.abs(line.quantity), 0);
            const when = sameDay ? documentTime(document.documentDate, document.createdAt) : formatDate(document.documentDate);
            return (
              <tr key={document.id} className="motion-table-row border-t border-(--c-line-2) hover:bg-(--c-surface-2)">
                <TableCell className="cell-doc align-top">
                  <span className="block whitespace-nowrap font-semibold">{formatDocumentType(document)} #{document.number}</span>
                  <span className="block whitespace-nowrap text-xs text-(--c-muted)">
                    {when ? `${when}, ` : ""}
                    {document.warehouse.name}
                  </span>
                  {document.partner?.name ? <span className="block max-w-52 text-pretty text-xs font-medium">{document.partner.name}</span> : null}
                  {document.externalNumber ? <span className="block text-xs text-(--c-muted)">Factura {document.externalNumber}</span> : null}
                  {document.type === "RETURN" && document.notes ? (
                    <span className="block max-w-52 text-pretty text-xs text-(--c-muted)">{document.notes}</span>
                  ) : null}
                </TableCell>
                <TableCell className="cell-body">
                  <DocumentLines lines={document.lines} isSale={document.type === "SALE"} photoOf={photoOf} />
                </TableCell>
                <TableCell className="cell-pay">
                  {document.type === "SALE" && canModify ? (
                    <SalePaymentMethodControl documentId={document.id} value={document.paymentMethod} />
                  ) : (
                    <SalePaymentMethodBadge value={document.paymentMethod} />
                  )}
                </TableCell>
                <TableCell align="right" className="cell-sum whitespace-nowrap">
                  <span className="block font-semibold tabular-nums">{formatMoney(docTotal)} lei</span>
                  <span className="block text-xs text-(--c-muted)">
                    {COMPANY.vatPayer ? `TVA ${formatMoney(docTotal / 6)}` : `${formatNumber(totalUnits)} buc.`}
                  </span>
                </TableCell>
                <TableCell align="right" className="cell-acts">
                  <div className="flex items-center justify-end gap-1.5">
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
                        discountPercent={document.discountPercent == null ? null : Number(document.discountPercent)}
                      />
                    ) : null}
                  </div>
                </TableCell>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
