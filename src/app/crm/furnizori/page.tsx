import { Suspense } from "react";
import Link from "next/link";
import { Mail, Phone, Search } from "lucide-react";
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
import { telHref } from "@/lib/phone";
import { PartnerFacts, PartnerProfileDrawer } from "../_components/partner-profile-drawer";
import { ShareBlocks } from "../_components/share-blocks";
import {
  BandFigure,
  BandStats,
  EmptyState,
  FilterField,
  FilterReset,
  FilterSubmit,
  StatusBadge,
  TableCell,
  TableHead,
  WorkspaceSkeleton,
  filterControlCls,
  smallButtonCls,
} from "../_components/ui";
import { countOf, formatDate, formatMoney, formatNumber } from "../_components/format";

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
      <CrmHeader
        section="furnizori"
        role={appUser.role}
        hero={
          <Suspense fallback={<div aria-hidden="true" className="skeleton-pulse mt-4 h-36 rounded-[0.375rem] bg-(--c-surface)" />}>
            <SupplyBand dataPromise={dataPromise} />
          </Suspense>
        }
      >
        {canModify ? <PartnerFormDialog defaultKind="SUPPLIER" triggerLabel="Adaugă furnizor" /> : null}
      </CrmHeader>
      <Suspense fallback={<WorkspaceSkeleton rows={8} />}>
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

  const mostSupplied = Math.max(...partners.map((p) => p.suppliedLei), 1);

  const hrefFor = (supplierId?: string) => {
    const qs = new URLSearchParams();
    if (searchQuery) qs.set("q", searchQuery);
    if (supplierId) qs.set("furnizor", supplierId);
    const s = qs.toString();
    return s ? `/crm/furnizori?${s}` : "/crm/furnizori";
  };

  return (
    <section className="motion-page grid grid-cols-1 gap-3 p-4 lg:px-6">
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
        {filtered.length === 0 ? (
          partners.length === 0 ? (
            <EmptyState title="Încă niciun furnizor" part="p13735-1z">
              Adaugă-i pe cei de la care iei marfă: îi alegi apoi la recepții și la comenzi.
            </EmptyState>
          ) : (
            <EmptyState title="Niciun furnizor găsit" part="p13735-1z">Încearcă alt nume sau alt număr de telefon.</EmptyState>
          )
        ) : (
          <table className="crm-table w-full border-collapse text-left text-sm">
            <thead className="border-b border-(--c-line-2) bg-(--c-surface-2)">
              <tr>
                <TableHead>Furnizor</TableHead>
                <TableHead secondary>Contact</TableHead>
                <TableHead secondary>Adresă și condiții</TableHead>
                <TableHead secondary>IDNO</TableHead>
                <TableHead align="right">Marfă primită</TableHead>
                <TableHead align="right" secondary>Ultima recepție</TableHead>
                {canModify ? <TableHead align="right"><span className="sr-only">Acțiuni</span></TableHead> : null}
              </tr>
            </thead>
            <tbody>
              {filtered.map((partner) => {
                const phoneLink = telHref(partner.phone);
                return (
                  <tr key={partner.id} className="motion-table-row border-t border-(--c-line-2) first:border-t-0 hover:bg-(--c-surface-2)">
                    <TableCell>
                      <Link
                        href={hrefFor(openSupplier?.id === partner.id ? undefined : partner.id)}
                        scroll={false}
                        className="font-semibold underline-offset-4 hover:underline"
                      >
                        {partner.name}
                      </Link>
                      <span className="block text-xs text-(--c-muted)">
                        {countOf(partner.receiptCount, "o recepție", "recepții")}
                        {partner._count.externalOrders > 0 ? `, ${countOf(partner._count.externalOrders, "o comandă", "comenzi")} pentru clienți` : ""}
                        {partner.kind === "BOTH" ? ", e și client" : ""}
                      </span>
                      {phoneLink ? <a href={phoneLink} className="text-xs tabular-nums underline-offset-4 hover:underline lg:hidden">{partner.phone}</a> : null}
                    </TableCell>
                    <TableCell secondary>
                      {partner.phone ? (
                        phoneLink ? (
                          <a href={phoneLink} className="block font-medium tabular-nums underline-offset-4 hover:underline">{partner.phone}</a>
                        ) : (
                          <span className="block">{partner.phone}</span>
                        )
                      ) : null}
                      {partner.email ? (
                        <a href={`mailto:${partner.email}`} className="block text-xs text-(--c-muted) hover:underline">{partner.email}</a>
                      ) : null}
                    </TableCell>
                    <TableCell secondary className="max-w-xs">
                      {partner.address}
                      {partner.notes ? <span className="block text-xs text-(--c-muted)">{partner.notes}</span> : null}
                    </TableCell>
                    <TableCell secondary className="tabular-nums text-(--c-muted)">
                      {partner.idno}
                      {partner.vatCode ? <span className="block text-xs">TVA {partner.vatCode}</span> : null}
                    </TableCell>
                    <TableCell align="right" className="whitespace-nowrap lg:min-w-44">
                      <span className="font-semibold tabular-nums">{formatMoney(partner.suppliedLei)} lei</span>
                      <span className="crm-bar mt-1">
                        <span style={{ width: `${(Math.max(partner.suppliedLei, 0) / mostSupplied) * 100}%` }} />
                      </span>
                      {partner.kind === "BOTH" && partner.balanceLei !== 0 ? (
                        <span className="block text-xs tabular-nums text-(--c-muted)">sold ca client: {formatMoney(partner.balanceLei)} lei</span>
                      ) : null}
                    </TableCell>
                    <TableCell align="right" secondary className="whitespace-nowrap text-(--c-muted)">
                      {partner.lastReceiptAt ? formatDate(partner.lastReceiptAt) : ""}
                    </TableCell>
                    {canModify ? (
                      <TableCell align="right">
                        <div className="flex items-center justify-end gap-1.5">
                          {partner.kind === "BOTH" ? (
                            <PartnerLedgerButton compact balanceLei={partner.balanceLei} partnerId={partner.id} partnerName={partner.name} />
                          ) : null}
                          <RowMenu label={partner.name}>
                            <PartnerFormDialog partner={toPartnerFormValue(partner)} triggerKind="row" triggerLabel="Editează" />
                            <PartnerDeleteButton partnerId={partner.id} partnerName={partner.name} />
                          </RowMenu>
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

/** De la cine vine marfa: totalul și fiecare furnizor, lat cât a livrat. */
async function SupplyBand({ dataPromise }: { dataPromise: Promise<PartnersData> }) {
  const { partners } = await dataPromise;
  const total = (pick: (partner: PartnerRow) => number) => partners.reduce((sum, partner) => sum + pick(partner), 0);
  const suppliers = partners.filter((partner) => partner.suppliedLei > 0).sort((a, b) => b.suppliedLei - a.suppliedLei);
  const rest = suppliers.slice(6);
  const restLei = rest.reduce((sum, partner) => sum + partner.suppliedLei, 0);

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <BandFigure label="Marfă primită de la furnizori" value={`${formatMoney(total((partner) => partner.suppliedLei))} lei`} />
        <BandStats
          stats={[
            { label: "Furnizori", value: formatNumber(partners.length) },
            { label: "Recepții", value: formatNumber(total((partner) => partner.receiptCount)) },
            { label: "Comenzi clienți", value: formatNumber(total((partner) => partner._count.externalOrders)) },
          ]}
        />
      </div>
      <ShareBlocks
        label="Câtă marfă a venit de la fiecare"
        blocks={[
          ...suppliers.slice(0, 6).map((partner) => ({
            key: partner.id,
            name: partner.name,
            value: `${formatMoney(partner.suppliedLei)} lei`,
            amount: partner.suppliedLei,
            href: `/crm/furnizori?furnizor=${partner.id}`,
          })),
          ...(restLei > 0 ? [{ key: "rest", name: `alți ${formatNumber(rest.length)}`, value: `${formatMoney(restLei)} lei`, amount: restLei }] : []),
        ]}
      />
    </div>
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
      subtitle={`${formatPartnerKind(supplier.kind)}, ${countOf(supplier.receiptCount, "o recepție", "recepții")}`}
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
              className={smallButtonCls}
            >
              <Phone className="size-3.5" aria-hidden="true" /> Sună ({supplier.phone})
            </a>
          ) : null}
          {supplier.email ? (
            <a
              href={`mailto:${supplier.email}`}
              className={smallButtonCls}
            >
              <Mail className="size-3.5" aria-hidden="true" /> {supplier.email}
            </a>
          ) : null}
          <Link
            href={`/crm/documente?dtype=RECEIPT&partner=${supplier.id}`}
            className={`${smallButtonCls} ml-auto`}
          >
            Toate recepțiile
          </Link>
        </div>

        <PartnerFacts
          facts={[
            ["Marfă primită", `${formatMoney(supplier.suppliedLei)} lei`],
            ["IDNO", supplier.idno],
            ["Cod TVA", supplier.vatCode],
            ["Adresă", supplier.address],
            ["IBAN", supplier.iban],
            ["Bancă", supplier.bankName],
          ]}
        />

        {supplier.notes ? (
          <div className="rounded-[0.375rem] border border-(--c-amber-line) bg-(--c-amber-soft) px-3 py-2 text-xs text-(--c-amber)">
            <span className="font-semibold">Condiții / Observații:</span> {supplier.notes}
          </div>
        ) : null}
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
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
                      {formatDate(rec.documentDate)}, {rec.warehouse.name}
                    </span>
                    {rec.externalNumber ? (
                      <span className="block text-xs text-(--c-muted)">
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
            Comenzi pentru clienți ({detail.externalOrders.length})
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
