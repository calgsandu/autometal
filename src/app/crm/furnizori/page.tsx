import { Suspense } from "react";
import Link from "next/link";
import { Factory, Mail, PackagePlus, Phone, Search, Truck } from "lucide-react";
import { PartnerFormDialog, type PartnerFormValue } from "@/app/partners/partner-form-dialog";
import { PartnerDeleteButton } from "@/app/partners/partner-delete-button";
import { RowMenu } from "@/app/components/row-menu";
import { PartnerLedgerButton } from "@/app/partners/partner-ledger-button";
import {
  getPartnersData,
  getSupplierDetail,
  type PartnerRow,
  type PartnersData,
  type SupplierDetail,
} from "@/lib/partners/queries";
import { STATUS_LABELS } from "@/lib/external-orders/status";
import { canWriteCatalog } from "@/lib/roles";
import { CrmHeader } from "../_components/section-header";
import { requireCrmSection } from "../_components/guard";
import { telHref } from "../_components/copy-message";
import { PartnerProfileDrawer } from "../_components/partner-profile-drawer";
import {
  DailyMetric,
  FilterField,
  FilterReset,
  FilterSubmit,
  StatusBadge,
  TableCell,
  TableHead,
  WorkspaceSkeleton,
  filterControlCls,
} from "../_components/ui";
import { formatDate, formatMoney, formatNumber, formatText } from "../_components/format";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function PartnersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; furnizor?: string }>;
}) {
  const appUser = await requireCrmSection("furnizori");
  const { q, furnizor } = await searchParams;
  const canModify = canWriteCatalog(appUser.role);
  const dataPromise = getPartnersData();
  const detailPromise = furnizor ? getSupplierDetail(furnizor) : null;

  return (
    <>
      <CrmHeader section="furnizori" role={appUser.role}>
        {canModify ? <PartnerFormDialog defaultKind="SUPPLIER" triggerLabel="Adaugă furnizor" /> : null}
      </CrmHeader>
      <Suspense fallback={<WorkspaceSkeleton cards={3} rows={8} />}>
        <Loader
          dataPromise={dataPromise}
          detailPromise={detailPromise}
          openId={furnizor ?? null}
          searchQuery={q?.trim() ?? ""}
          canModify={canModify}
        />
      </Suspense>
    </>
  );
}

async function Loader({
  dataPromise,
  detailPromise,
  openId,
  searchQuery,
  canModify,
}: {
  dataPromise: Promise<PartnersData>;
  detailPromise: Promise<SupplierDetail> | null;
  openId: string | null;
  searchQuery: string;
  canModify: boolean;
}) {
  const [data, detail] = await Promise.all([dataPromise, detailPromise]);
  const open = openId ? data.partners.find((p) => p.id === openId) ?? null : null;
  return (
    <PartnersWorkspace
      canModify={canModify}
      partners={data.partners}
      openSupplier={open}
      supplierDetail={detail}
      searchQuery={searchQuery}
    />
  );
}

function PartnersWorkspace({
  canModify,
  partners,
  openSupplier,
  supplierDetail,
  searchQuery,
}: {
  canModify: boolean;
  partners: PartnerRow[];
  openSupplier: PartnerRow | null;
  supplierDetail: SupplierDetail | null;
  searchQuery: string;
}) {
  const qLower = searchQuery.toLowerCase();
  const filtered = qLower
    ? partners.filter((p) =>
        [p.name, p.phone, p.idno, p.email, p.address, p.notes]
          .filter(Boolean)
          .some((field) => field!.toLowerCase().includes(qLower)),
      )
    : partners;

  const totalSuppliedLei = partners.reduce((sum, p) => sum + p.suppliedLei, 0);
  const totalReceipts = partners.reduce((sum, p) => sum + p.receiptCount, 0);
  const totalExtOrders = partners.reduce((sum, p) => sum + p._count.externalOrders, 0);

  const hrefFor = (supplierId?: string) => {
    const qs = new URLSearchParams();
    if (searchQuery) qs.set("q", searchQuery);
    if (supplierId) qs.set("furnizor", supplierId);
    const s = qs.toString();
    return s ? `/crm/furnizori?${s}` : "/crm/furnizori";
  };

  return (
    <section className="motion-page grid grid-cols-1 gap-4 p-4 lg:px-6 lg:py-3">
      <div className="stat-strip grid sm:grid-cols-3">
        <DailyMetric icon={Factory} label="Furnizori activi" value={formatNumber(partners.length)} />
        <DailyMetric
          icon={PackagePlus}
          label="Marfă recepționată"
          value={`${formatMoney(totalSuppliedLei)} lei`}
          hint={`${formatNumber(totalReceipts)} recepții`}
        />
        <DailyMetric
          icon={Truck}
          label="Comenzi speciale (La comandă)"
          value={formatNumber(totalExtOrders)}
        />
      </div>

      {openSupplier && supplierDetail ? (
        <SupplierProfileDrawer
          canModify={canModify}
          supplier={openSupplier}
          detail={supplierDetail}
          closeHref={hrefFor()}
        />
      ) : null}

      <form action="/crm/furnizori" method="get" className="flex flex-wrap items-center gap-2">
        <FilterField icon={<Search />} label="Caută furnizor" active={Boolean(searchQuery)}>
          <input
            className={`${filterControlCls} w-52 sm:w-64 cursor-text`}
            name="q"
            defaultValue={searchQuery}
            placeholder="Nume, telefon, IDNO…"
          />
        </FilterField>
        <FilterSubmit label="Caută" />
        {searchQuery ? <FilterReset href="/crm/furnizori" /> : null}
      </form>

      <div className="overflow-hidden crm-card">
        <div className="overflow-x-auto">
          <table className="crm-table w-full min-w-[780px] border-collapse text-left text-sm">
            <thead className="border-b border-(--c-line) bg-(--c-surface-2)">
              <tr>
                <TableHead>Furnizor</TableHead>
                <TableHead secondary>IDNO / TVA</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead secondary>Adresă / Observații</TableHead>
                <TableHead align="right">Aprovizionat</TableHead>
                <TableHead align="right" secondary>Operațiuni</TableHead>
                {canModify ? <TableHead align="right">Acțiuni</TableHead> : null}
              </tr>
            </thead>
            <tbody>
              {filtered.map((partner) => {
                const phoneLink = telHref(partner.phone);
                return (
                  <tr
                    key={partner.id}
                    className="motion-table-row border-t border-(--c-line-2) align-top hover:bg-(--c-surface-2)"
                  >
                    <TableCell className="font-semibold text-(--c-ink)">
                      <Link
                        href={hrefFor(openSupplier?.id === partner.id ? undefined : partner.id)}
                        scroll={false}
                        className="text-(--c-accent-strong) hover:underline"
                      >
                        {partner.name}
                      </Link>
                      <span className="mt-0.5 block text-xs font-normal text-(--c-muted)">
                        {formatPartnerKind(partner.kind)}
                        {partner.lastReceiptAt ? ` · ultima recepție ${formatDate(partner.lastReceiptAt)}` : ""}
                      </span>
                    </TableCell>
                    <TableCell secondary className="text-xs tabular-nums">
                      <span className="block">{formatText(partner.idno)}</span>
                      {partner.vatCode ? (
                        <span className="mt-0.5 block text-(--c-muted-2)">TVA {partner.vatCode}</span>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-(--c-muted)">
                      {partner.phone ? (
                        phoneLink ? (
                          <a href={phoneLink} className="block font-medium text-(--c-ink-2) hover:underline">
                            {partner.phone}
                          </a>
                        ) : (
                          <span className="block">{partner.phone}</span>
                        )
                      ) : (
                        <span className="block">-</span>
                      )}
                      {partner.email ? (
                        <a href={`mailto:${partner.email}`} className="mt-0.5 block text-xs hover:underline">
                          {partner.email}
                        </a>
                      ) : null}
                    </TableCell>
                    <TableCell secondary className="max-w-xs text-(--c-muted)">
                      {formatText(partner.address)}
                      {partner.notes ? (
                        <span className="mt-0.5 block text-xs text-(--c-muted-2)">{partner.notes}</span>
                      ) : null}
                    </TableCell>
                    <TableCell align="right">
                      <span className="block font-semibold tabular-nums text-(--c-ink)">
                        {partner.suppliedLei > 0 ? `${formatMoney(partner.suppliedLei)} lei` : "—"}
                      </span>
                      {partner.kind === "BOTH" && partner.balanceLei !== 0 ? (
                        <span className="mt-0.5 block text-xs tabular-nums text-(--c-muted)">
                          sold client: {formatMoney(partner.balanceLei)} lei
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell align="right" secondary>
                      <span className="font-semibold tabular-nums text-(--c-ink)">
                        {formatNumber(partner.receiptCount)} recepții
                      </span>
                      <span className="mt-0.5 block text-xs text-(--c-muted-2)">
                        {partner._count.externalOrders} comenzi externe
                      </span>
                    </TableCell>
                    {canModify ? (
                      <TableCell align="right">
                        <div className="flex justify-end gap-1.5">
                          {partner.kind === "BOTH" ? (
                            <PartnerLedgerButton
                              balanceLei={partner.balanceLei}
                              partnerId={partner.id}
                              partnerName={partner.name}
                            />
                          ) : null}
                          <RowMenu label={partner.name}>
                            <PartnerFormDialog
                              partner={toPartnerFormValue(partner)}
                              triggerKind="row"
                              triggerLabel="Editează"
                            />
                            <PartnerDeleteButton
                              partnerId={partner.id}
                              partnerName={partner.name}
                            />
                          </RowMenu>
                        </div>
                      </TableCell>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 ? (
          <div className="px-4 py-12 text-center text-sm text-(--c-muted)">
            {partners.length === 0 ? "Nu există furnizori încă." : "Niciun furnizor nu corespunde căutării."}
          </div>
        ) : null}
      </div>
    </section>
  );
}

function SupplierProfileDrawer({
  canModify,
  supplier,
  detail,
  closeHref,
}: {
  canModify: boolean;
  supplier: PartnerRow;
  detail: SupplierDetail;
  closeHref: string;
}) {
  const phoneLink = telHref(supplier.phone);

  return (
    <PartnerProfileDrawer
      title={supplier.name}
      subtitle={`${formatPartnerKind(supplier.kind)} · ${formatNumber(supplier.receiptCount)} recepții`}
      closeHref={closeHref}
      actions={
        canModify ? (
          <>
            {supplier.kind === "BOTH" ? (
              <PartnerLedgerButton
                balanceLei={supplier.balanceLei}
                partnerId={supplier.id}
                partnerName={supplier.name}
              />
            ) : null}
            <PartnerFormDialog
              partner={toPartnerFormValue(supplier)}
              triggerKind="row"
              triggerLabel="Editează"
            />
          </>
        ) : null
      }
    >
      <div className="crm-card grid gap-3 p-4 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          {phoneLink ? (
            <a
              href={phoneLink}
              className="button-secondary inline-flex items-center gap-1.5 rounded-full border border-(--c-line) bg-(--c-surface) px-3 py-1 text-xs font-medium text-(--c-ink) hover:border-(--c-line-strong)"
            >
              <Phone className="size-3.5" aria-hidden="true" /> Sună ({supplier.phone})
            </a>
          ) : null}
          {supplier.email ? (
            <a
              href={`mailto:${supplier.email}`}
              className="button-secondary inline-flex items-center gap-1.5 rounded-full border border-(--c-line) bg-(--c-surface) px-3 py-1 text-xs font-medium text-(--c-ink) hover:border-(--c-line-strong)"
            >
              <Mail className="size-3.5" aria-hidden="true" /> {supplier.email}
            </a>
          ) : null}
          <Link
            href={`/crm/documente?dtype=RECEIPT&partner=${supplier.id}`}
            className="button-secondary ml-auto inline-flex items-center gap-1.5 rounded-full border border-(--c-line) bg-(--c-surface) px-3 py-1 text-xs font-medium text-(--c-accent-strong) hover:border-(--c-line-strong)"
          >
            Toate recepțiile →
          </Link>
        </div>

        <dl className="grid gap-x-6 gap-y-2 border-t border-(--c-line-2) pt-3 text-xs sm:grid-cols-3">
          <div>
            <dt className="text-(--c-muted-2)">IDNO / Cod TVA</dt>
            <dd className="mt-0.5 font-medium text-(--c-ink)">
              {formatText(supplier.idno)}
              {supplier.vatCode ? ` · TVA ${supplier.vatCode}` : ""}
            </dd>
          </div>
          <div>
            <dt className="text-(--c-muted-2)">IBAN / Bancă</dt>
            <dd className="mt-0.5 font-mono text-[11px] text-(--c-ink)">
              {supplier.iban ?? "—"}
              {supplier.bankName ? ` (${supplier.bankName})` : ""}
            </dd>
          </div>
          <div>
            <dt className="text-(--c-muted-2)">Total aprovizionat</dt>
            <dd className="mt-0.5 font-semibold text-(--c-ink)">
              {formatMoney(supplier.suppliedLei)} lei
            </dd>
          </div>
        </dl>

        {supplier.notes ? (
          <div className="rounded-xl border border-(--c-amber-line) bg-(--c-amber-soft) px-3 py-2 text-xs text-(--c-amber)">
            <span className="font-semibold">Condiții / Observații:</span> {supplier.notes}
          </div>
        ) : null}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="crm-card p-4">
          <h3 className="text-sm font-semibold text-(--c-ink)">
            Recepții recente ({detail.receipts.length})
          </h3>
          {detail.receipts.length === 0 ? (
            <p className="mt-2 text-sm text-(--c-muted)">Nicio recepție înregistrată.</p>
          ) : (
            <ul className="mt-2.5 grid gap-2 text-xs">
              {detail.receipts.map((rec) => (
                <li key={rec.id} className="flex items-center justify-between gap-2 border-t border-(--c-line-2) pt-2 first:border-0 first:pt-0">
                  <div>
                    <span className="font-semibold text-(--c-ink)">Recepție #{rec.number}</span>
                    <span className="ml-1.5 text-(--c-muted)">
                      {formatDate(rec.documentDate)} · {rec.warehouse.name}
                    </span>
                    {rec.externalNumber ? (
                      <span className="block font-mono text-[11px] text-(--c-muted-2)">
                        Factură: {rec.externalNumber}
                      </span>
                    ) : null}
                  </div>
                  <span className="font-semibold tabular-nums text-(--c-ink)">
                    {formatMoney(rec.totalLei)} lei
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="crm-card p-4">
          <h3 className="text-sm font-semibold text-(--c-ink)">
            Comenzi speciale „La comandă” ({detail.externalOrders.length})
          </h3>
          {detail.externalOrders.length === 0 ? (
            <p className="mt-2 text-sm text-(--c-muted)">Nicio comandă externă.</p>
          ) : (
            <ul className="mt-2.5 grid gap-2 text-xs">
              {detail.externalOrders.map((ord) => (
                <li key={ord.id} className="flex items-center justify-between gap-2 border-t border-(--c-line-2) pt-2 first:border-0 first:pt-0">
                  <div className="min-w-0">
                    <span className="font-semibold text-(--c-ink)">#{ord.number}</span>{" "}
                    <span className="text-(--c-ink-2)">{ord.productName}</span>
                    <span className="block text-(--c-muted)">Client: {ord.customerName}</span>
                  </div>
                  <StatusBadge
                    tone={
                      ord.status === "LIVRAT"
                        ? "green"
                        : ord.status === "ANULAT"
                          ? "red"
                          : "blue"
                    }
                  >
                    {STATUS_LABELS[ord.status]}
                  </StatusBadge>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </PartnerProfileDrawer>
  );
}

function toPartnerFormValue(partner: PartnerRow): PartnerFormValue {
  return {
    id: partner.id,
    name: partner.name,
    kind: partner.kind,
    phone: partner.phone ?? "",
    email: partner.email ?? "",
    address: partner.address ?? "",
    idno: partner.idno ?? "",
    vatCode: partner.vatCode ?? "",
    iban: partner.iban ?? "",
    bankName: partner.bankName ?? "",
    bankCode: partner.bankCode ?? "",
    notes: partner.notes ?? "",
    discountPercent:
      partner.discountPercent === null ? "" : String(partner.discountPercent),
  };
}

function formatPartnerKind(kind: PartnerRow["kind"]) {
  if (kind === "SUPPLIER") return "Furnizor";
  if (kind === "CUSTOMER") return "Client";
  return "Furnizor și client";
}
