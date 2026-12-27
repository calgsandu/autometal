import { Suspense } from "react";
import Link from "next/link";
import { CalendarDays, CreditCard, Download, FileText, Search, Undo2, Users, Warehouse } from "lucide-react";
import { SalePaymentMethodBadge, SalePaymentMethodControl } from "@/app/operations/sale-payment-method-control";
import { DocumentDetailsButton } from "@/app/operations/document-details";
import { DocumentRowActions } from "@/app/operations/document-row-actions";
import { RowMenu } from "@/app/components/row-menu";
import { getDocumentsData, type DocumentRow, type DocumentsData, type DocumentsSearchParams } from "@/lib/documents/queries";
import { formatDateInputValue } from "@/lib/operations/date-input";
import { crmDocumentsHref, crmSectionHref } from "@/lib/crm/urls";
import { canWriteCatalog } from "@/lib/roles";
import { getPhotoOf, type PhotoOf } from "@/lib/vitrina/photos";
import { BarStrip } from "../_components/bar-strip";
import { CrmHeader } from "../_components/section-header";
import { requireCrmSection } from "../_components/guard";
import { PartCell, PartPhoto } from "../_components/part-cell";
import {
  BandFigure,
  EmptyState,
  FilterField,
  FilterReset,
  FilterSubmit,
  FilterTabs,
  Pagination,
  TableCell,
  TableHead,
  WorkspaceSkeleton,
  filterControlCls,
} from "../_components/ui";
import { toDocLines, toDocumentDetails } from "../_components/documents-table";
import { countOf, formatDate, formatDocumentType, formatMoney, formatNumber } from "../_components/format";
import { MobileFilters } from "../_components/mobile-filters";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function DocumentsPage({
  searchParams,
}: {
  searchParams: Promise<DocumentsSearchParams>;
}) {
  const appUser = await requireCrmSection("documente");
  const params = await searchParams;
  const canModify = canWriteCatalog(appUser.role);
  const dataPromise = getDocumentsData({
    q: params.q,
    dtype: params.dtype,
    wh: params.wh,
    pay: params.pay,
    partner: params.partner,
    from: params.from,
    to: params.to,
    dpage: params.dpage,
  });
  const key = [params.q, params.dtype, params.wh, params.pay, params.partner, params.from, params.to, params.dpage].join(":");

  return (
    <>
      <CrmHeader
        section="documente"
        role={appUser.role}
        hero={
          <Suspense fallback={<div aria-hidden="true" className="skeleton-pulse mt-4 h-52 rounded-[0.375rem] bg-(--c-surface)" />}>
            <MonthsBand dataPromise={dataPromise} />
          </Suspense>
        }
      />
      <Suspense key={key} fallback={<WorkspaceSkeleton filters={5} rows={8} />}>
        <DocumentsWorkspace dataPromise={dataPromise} canModify={canModify} />
      </Suspense>
    </>
  );
}

const monthFormat = new Intl.DateTimeFormat("ro-MD", { timeZone: "UTC", month: "long", year: "numeric" });
const shortMonthFormat = new Intl.DateTimeFormat("ro-MD", { timeZone: "UTC", month: "short" });
const documentsOf = (count: number) => countOf(count, "un document", "documente");

/** Lunile registrului: apeși o lună și rămâi cu documentele ei. */
async function MonthsBand({ dataPromise }: { dataPromise: Promise<DocumentsData> }) {
  const { filters, months, total } = await dataPromise;
  const { from, to } = filters;
  const range = (month: string) => {
    const [year, number] = month.split("-").map(Number);
    return { from: `${month}-01`, to: new Date(Date.UTC(year, number, 0)).toISOString().slice(0, 10) };
  };
  const selected = months.find(({ month }) => range(month).from === from && range(month).to === to);
  return (
    <div className="mt-4 grid gap-3">
      <BandFigure
        label={selected ? `În ${monthFormat.format(new Date(`${selected.month}-01`))}` : from || to ? "În perioada aleasă" : filters.q || filters.wh || filters.pay || filters.partner || filters.dtype ? "Trec de filtre" : "În registru"}
        value={documentsOf(total)}
      />
      <div style={{ maxWidth: `${months.length * 8}rem` }}>
        <BarStrip
          label="Documente pe luni"
          format={formatNumber}
          phoneBars={12}
          bars={months.map(({ month, count }) => {
            const date = new Date(`${month}-01`);
            const current = month === selected?.month;
            return {
              key: month,
              label: shortMonthFormat.format(date).replace(".", ""),
              value: count,
              tip: `${monthFormat.format(date)}: ${documentsOf(count)}`,
              href: crmDocumentsHref({ ...filters, ...(current ? { from: "", to: "" } : range(month)) }),
              current,
            };
          })}
        />
      </div>
    </div>
  );
}

const TYPES = [
  { key: "SALE", label: "Vânzări" },
  { key: "RECEIPT", label: "Recepții" },
  { key: "RETURN", label: "Retururi" },
  { key: "ADJUSTMENT", label: "Transferuri și inventare" },
] as const;

async function DocumentsWorkspace({ dataPromise, canModify }: { dataPromise: Promise<DocumentsData>; canModify: boolean }) {
  const [data, photoOf] = await Promise.all([dataPromise, getPhotoOf()]);
  const { documents, counts, filters, partners, warehouses, page, pageCount, total, pageSize } = data;
  // Fără asta, editarea unei recepții arăta „Nu există furnizori" cu selectul
  // dezactivat, deși furnizorii existau: prop-ul pur și simplu nu era dat.
  const suppliers = partners.filter((p) => p.kind === "SUPPLIER" || p.kind === "BOTH");
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);
  // Căutarea se vede mereu; butonul „Filtre" de pe telefon numără doar ce ascunde.
  const hiddenFilters = [filters.wh, filters.pay, filters.partner, filters.from, filters.to].filter(Boolean).length;
  const filtered = hiddenFilters > 0 || Boolean(filters.q || filters.dtype);

  return (
    <section className="motion-page grid grid-cols-1 gap-3 p-4 lg:px-6">
      <FilterTabs
        label="Tipul documentului"
        tabs={[
          { key: "toate", label: "Toate", href: crmDocumentsHref({ ...filters, dtype: "" }), active: !filters.dtype },
          ...TYPES.map(({ key, label }) => ({
            key,
            label,
            count: counts[key] ?? 0,
            href: crmDocumentsHref({ ...filters, dtype: key }),
            active: filters.dtype === key,
          })),
        ]}
      />
      <form action="/crm/documente" method="get" className="flex flex-wrap items-center gap-2">
        {filters.dtype ? <input type="hidden" name="dtype" value={filters.dtype} /> : null}
        <FilterField icon={<Search />} label="Caută document" active={Boolean(filters.q)}>
          <input
            className={`${filterControlCls} w-44 sm:w-52 cursor-text`}
            name="q"
            defaultValue={filters.q}
            placeholder="#nr, factură, cod, piesă"
          />
        </FilterField>
        <MobileFilters active={hiddenFilters}>
          <FilterField icon={<Warehouse />} label="Depozit" active={Boolean(filters.wh)}>
            <select className={filterControlCls} name="wh" defaultValue={filters.wh}>
              <option value="">Toate depozitele</option>
              {warehouses.map((warehouse) => (
                <option key={warehouse.id} value={warehouse.id}>
                  {warehouse.name}
                </option>
              ))}
            </select>
          </FilterField>
          <FilterField icon={<CreditCard />} label="Plată" active={Boolean(filters.pay)}>
            <select className={filterControlCls} name="pay" defaultValue={filters.pay}>
              <option value="">Orice plată</option>
              <option value="CASH">Numerar</option>
              <option value="CARD">Card</option>
              <option value="CREDIT">Pe datorie</option>
              <option value="TRANSFER">Transfer bancar</option>
              <option value="NONE">Nespecificat</option>
            </select>
          </FilterField>
          <FilterField icon={<Users />} label="Partener" active={Boolean(filters.partner)}>
            <select className={`${filterControlCls} max-w-48`} name="partner" defaultValue={filters.partner}>
              <option value="">Toți partenerii</option>
              {partners.map((partner) => (
                <option key={partner.id} value={partner.id}>
                  {partner.name}
                </option>
              ))}
            </select>
          </FilterField>
          <FilterField icon={<CalendarDays />} label="De la" active={Boolean(filters.from)}>
            <input className={filterControlCls} type="date" name="from" defaultValue={filters.from} />
          </FilterField>
          <span className="text-(--c-faint)" aria-hidden="true">–</span>
          <FilterField icon={<CalendarDays />} label="Până la" active={Boolean(filters.to)}>
            <input className={filterControlCls} type="date" name="to" defaultValue={filters.to} />
          </FilterField>
          <FilterSubmit />
          {filtered ? <FilterReset href={crmSectionHref("documente")} /> : null}
        </MobileFilters>
      </form>

      <div className="overflow-hidden crm-card">
        {documents.length === 0 ? (
          <EmptyState title={filtered ? "Niciun document găsit" : "Registrul e gol"} part="p41711-1w">
            {filtered
              ? "Niciun document nu trece de filtrele astea. Lărgește perioada sau caută doar după număr."
              : "Fiecare vânzare, recepție, retur și transfer ajunge aici singură, cu piesele și documentele ei."}
          </EmptyState>
        ) : (
          <table className="crm-table-cards w-full text-left text-sm">
            <thead className="border-b border-(--c-line) bg-(--c-surface-2) max-lg:hidden">
              <tr>
                <TableHead>Document</TableHead>
                <TableHead>Piese</TableHead>
                <TableHead>Partener</TableHead>
                <TableHead>Plată</TableHead>
                <TableHead align="right">Total</TableHead>
                <TableHead align="right">
                  <span className="sr-only">Acțiuni</span>
                </TableHead>
              </tr>
            </thead>
            <tbody className="divide-y divide-(--c-line-2)">
              {documents.map((d) => (
                <tr key={d.id}>
                  <TableCell className="cell-doc lg:whitespace-nowrap">
                    <span className="block font-semibold">{formatDocumentType(d)} #{d.number}</span>
                    <span className="block text-xs text-(--c-muted)">
                      {formatDate(d.documentDate)}, {placeOf(d)}
                      {d.externalNumber ? `, factura ${d.externalNumber}` : ""}
                      {d.partner ? <span className="lg:hidden">, {d.partner.name}</span> : null}
                    </span>
                  </TableCell>
                  <TableCell className="cell-body lg:w-[42%]"><DocumentParts lines={d.lines} photoOf={photoOf} /></TableCell>
                  <TableCell className="max-lg:hidden">{d.partner?.name}</TableCell>
                  <TableCell className="cell-pay">
                    {d.type === "SALE" && canModify ? (
                      <SalePaymentMethodControl documentId={d.id} value={d.paymentMethod} />
                    ) : d.type === "SALE" || d.type === "RETURN" ? (
                      <SalePaymentMethodBadge value={d.paymentMethod} />
                    ) : null}
                  </TableCell>
                  <TableCell align="right" className="cell-sum whitespace-nowrap font-semibold tabular-nums">{documentTotal(d)}</TableCell>
                  <TableCell align="right" className="cell-acts">
                    <div className="flex items-center justify-end gap-1.5">
                      <DocumentDetailsButton details={toDocumentDetails(d, canModify, photoOf)} />
                      <RowMenu label={`${formatDocumentType(d)} #${d.number}`}>
                        {canModify && d.type === "SALE" ? (
                          <Link href={`/crm/retururi?nou=1&vanzare=${d.id}`} className="text-(--c-ink)">
                            <Undo2 className="size-4 text-(--c-muted-2)" aria-hidden="true" /> Creează retur
                          </Link>
                        ) : null}
                        <a href={`/api/export/document/${d.id}/pdf`} className="text-(--c-ink)">
                          <FileText className="size-4 text-(--c-muted-2)" aria-hidden="true" /> PDF intern
                        </a>
                        {d.type !== "ADJUSTMENT" ? (
                          <a href={`/api/export/invoice/${d.id}`} className="text-(--c-ink)">
                            <Download className="size-4 text-(--c-muted-2)" aria-hidden="true" /> Excel intern
                          </a>
                        ) : null}
                        {canModify ? (
                          <DocumentRowActions
                            id={d.id}
                            title={`${formatDocumentType(d)} #${d.number}`}
                            documentDate={formatDateInputValue(d.documentDate)}
                            documentType={d.type}
                            notes={d.notes ?? ""}
                            partnerId={d.partner?.id ?? ""}
                            partnerName={d.partner?.name ?? ""}
                            suppliers={suppliers}
                            warehouses={warehouses}
                            warehouseId={d.warehouseId}
                            lines={toDocLines(d)}
                            discountPercent={d.discountPercent == null ? null : Number(d.discountPercent)}
                            isTransfer={Boolean(d.transferGroupId)}
                          />
                        ) : null}
                      </RowMenu>
                    </div>
                  </TableCell>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <Pagination
        page={page}
        pageCount={pageCount}
        hrefFor={(target) => crmDocumentsHref({ ...filters, dpage: target })}
        summary={total > pageSize ? `${start}–${end} din ${formatNumber(total)}` : null}
      />
    </section>
  );
}

/** Un transfer sunt două documente: unul scoate marfa, celălalt o pune. */
function placeOf(d: DocumentRow) {
  if (!d.transferGroupId) return d.warehouse.name;
  return `${d.lines.some((line) => line.quantity < 0) ? "din" : "în"} ${d.warehouse.name}`;
}

/** Ce e pe document: o piesă se citește întreagă, mai multe se recunosc din poze. */
function DocumentParts({ lines, photoOf }: { lines: DocumentRow["lines"]; photoOf: PhotoOf }) {
  if (lines.length === 1) {
    const [line] = lines;
    return (
      <PartCell
        product={line.product}
        photoOf={photoOf}
        code={line.product?.externalCode ?? line.externalCode}
        name={line.product?.description ?? line.externalName}
        quantity={Math.abs(line.quantity)}
      />
    );
  }
  const names = lines.map((line) => line.product?.description ?? line.externalName ?? "Piesă externă");
  return (
    <div className="flex items-center gap-1" title={names.join("\n")}>
      {lines.slice(0, 5).map((line) => <PartPhoto key={line.id} product={line.product} photoOf={photoOf} />)}
      <span className="ml-2 min-w-0 text-(--c-muted)">{countOf(lines.length, "o piesă", "piese")}</span>
    </div>
  );
}

function documentTotal(d: DocumentRow) {
  const value = Number(d.totalLei ?? d.totalEuro ?? 0);
  return value ? `${formatMoney(value)} lei` : null;
}
