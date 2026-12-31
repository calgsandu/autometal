import { Suspense } from "react";
import { Mail, Phone, Search, ShoppingBag, Users, Wallet } from "lucide-react";
import Link from "next/link";
import { PartnerFormDialog, type PartnerFormValue } from "@/app/partners/partner-form-dialog";
import { PartnerDeleteButton } from "@/app/partners/partner-delete-button";
import { PartnerPaymentDialog } from "@/app/partners/payment-dialog";
import { PartnerLedgerButton } from "@/app/partners/partner-ledger-button";
import { RowMenu } from "@/app/components/row-menu";
import {
  getCustomerDetail,
  getCustomersData,
  type CustomerDetail,
  type CustomerRow,
  type CustomersData,
} from "@/lib/partners/customers";
import { productLineLabel } from "@/lib/catalog/product-line-label";
import { salePaymentMethodLabel } from "@/lib/operations/sale-payment-method";
import { STATUS_LABELS } from "@/lib/external-orders/status";
import { canWriteCatalog } from "@/lib/roles";
import { CrmHeader } from "../_components/section-header";
import { requireCrmSection } from "../_components/guard";
import { CopyMessage } from "../_components/copy-message";
import { telHref } from "@/lib/phone";
import { PartnerProfileDrawer } from "../_components/partner-profile-drawer";
import {
  FilterField,
  FilterReset,
  FilterSubmit,
  HeroPanel,
  PastelCard,
  SegmentCount,
  StatusBadge,
  TableCell,
  TableHead,
  WorkspaceSkeleton,
  filterControlCls,
  segmentCls,
  segmentedCls,
  type PastelTone,
} from "../_components/ui";
import { formatDate, formatMoney, formatNumber, formatText } from "../_components/format";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type ClientFilter = "toti" | "datorie" | "discount";

function buildClientiHref(params: { client?: string; q?: string; filtru?: string }) {
  const qs = new URLSearchParams();
  if (params.q) qs.set("q", params.q);
  if (params.filtru && params.filtru !== "toti") qs.set("filtru", params.filtru);
  if (params.client) qs.set("client", params.client);
  const str = qs.toString();
  return str ? `/crm/clienti?${str}` : "/crm/clienti";
}

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ client?: string; q?: string; filtru?: string }>;
}) {
  const appUser = await requireCrmSection("clienti");
  const { client, q, filtru } = await searchParams;
  const activeFilter: ClientFilter =
    filtru === "datorie" || filtru === "discount" ? filtru : "toti";
  const canModify = canWriteCatalog(appUser.role);
  const dataPromise = getCustomersData();
  const detailPromise = client ? getCustomerDetail(client) : null;

  return (
    <>
      <CrmHeader section="clienti" role={appUser.role}>
        {canModify ? (
          <PartnerFormDialog defaultKind="CUSTOMER" triggerLabel="Adaugă client" />
        ) : null}
      </CrmHeader>
      <Suspense fallback={<WorkspaceSkeleton cards={3} rows={8} />}>
        <Loader
          canModify={canModify}
          dataPromise={dataPromise}
          detailPromise={detailPromise}
          openId={client ?? null}
          searchQuery={q?.trim() ?? ""}
          activeFilter={activeFilter}
        />
      </Suspense>
    </>
  );
}

async function Loader({
  canModify,
  dataPromise,
  detailPromise,
  openId,
  searchQuery,
  activeFilter,
}: {
  canModify: boolean;
  dataPromise: Promise<CustomersData>;
  detailPromise: Promise<CustomerDetail> | null;
  openId: string | null;
  searchQuery: string;
  activeFilter: ClientFilter;
}) {
  const [data, detail] = await Promise.all([dataPromise, detailPromise]);
  const open = openId ? data.customers.find((one) => one.id === openId) ?? null : null;

  const qLower = searchQuery.toLowerCase();
  const searched = qLower
    ? data.customers.filter((c) =>
        [c.name, c.phone, c.idno, c.email, c.notes, c.address]
          .filter(Boolean)
          .some((field) => field!.toLowerCase().includes(qLower)),
      )
    : data.customers;

  const filtered = searched.filter((c) => {
    if (activeFilter === "datorie") return c.debtLei > 0;
    if (activeFilter === "discount") return (c.discountPercent ?? 0) > 0;
    return true;
  });

  const debtorsCount = searched.filter((c) => c.debtLei > 0).length;
  const discountCount = searched.filter((c) => (c.discountPercent ?? 0) > 0).length;

  return (
    <section className="motion-page grid grid-cols-1 gap-4 p-4 lg:px-6 lg:py-3">
      <ClientsOverview
        customers={data.customers}
        searchQuery={searchQuery}
        activeFilter={activeFilter}
      />

      {open && detail ? (
        <CustomerProfileDrawer
          canModify={canModify}
          customer={open}
          detail={detail}
          closeHref={buildClientiHref({ q: searchQuery, filtru: activeFilter })}
        />
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <form action="/crm/clienti" method="get" className="flex flex-wrap items-center gap-2">
          {activeFilter !== "toti" ? (
            <input type="hidden" name="filtru" value={activeFilter} />
          ) : null}
          <FilterField icon={<Search />} label="Caută client" active={Boolean(searchQuery)}>
            <input
              className={`${filterControlCls} w-48 sm:w-64 cursor-text`}
              name="q"
              defaultValue={searchQuery}
              placeholder="Nume, telefon, IDNO…"
            />
          </FilterField>
          <FilterSubmit label="Caută" />
          {searchQuery || activeFilter !== "toti" ? <FilterReset href="/crm/clienti" /> : null}
        </form>

        <div className={segmentedCls}>
          <Link
            href={buildClientiHref({ q: searchQuery, filtru: "toti" })}
            className={segmentCls(activeFilter === "toti")}
          >
            Toți <SegmentCount active={activeFilter === "toti"} value={searched.length} />
          </Link>
          <Link
            href={buildClientiHref({ q: searchQuery, filtru: "datorie" })}
            className={segmentCls(activeFilter === "datorie")}
          >
            Cu datorie <SegmentCount active={activeFilter === "datorie"} value={debtorsCount} />
          </Link>
          <Link
            href={buildClientiHref({ q: searchQuery, filtru: "discount" })}
            className={segmentCls(activeFilter === "discount")}
          >
            Cu discount <SegmentCount active={activeFilter === "discount"} value={discountCount} />
          </Link>
        </div>
      </div>

      <div className="overflow-hidden crm-card">
        <div className="overflow-x-auto">
          <table className="crm-table w-full border-collapse text-left text-sm sm:min-w-[880px]">
            <thead className="border-b border-(--c-line) bg-(--c-surface-2)">
              <tr>
                <TableHead>Client</TableHead>
                <TableHead secondary>Contact</TableHead>
                <TableHead align="right" secondary>Discount</TableHead>
                <TableHead align="right" className="max-sm:hidden">Cumpărat</TableHead>
                <TableHead align="right" secondary>Plătit</TableHead>
                <TableHead align="right">Sold / Datorie</TableHead>
                <TableHead secondary>Ultima vânzare</TableHead>
                {canModify ? <TableHead align="right">Acțiuni</TableHead> : null}
              </tr>
            </thead>
            <tbody>
              {filtered.map((customer) => {
                const phoneLink = telHref(customer.phone);
                return (
                  <tr
                    key={customer.id}
                    className={`motion-table-row border-t border-(--c-line-2) align-top hover:bg-(--c-surface-2) ${
                      customer.id === openId ? "bg-(--c-hover)" : ""
                    }`}
                  >
                    <TableCell className="font-semibold text-(--c-ink)">
                      <Link
                        className="text-(--c-accent-strong) hover:underline"
                        href={buildClientiHref({
                          q: searchQuery,
                          filtru: activeFilter,
                          client: customer.id === openId ? undefined : customer.id,
                        })}
                        scroll={false}
                      >
                        {customer.name}
                      </Link>
                      <span className="mt-0.5 block text-xs font-normal text-(--c-muted)">
                        {formatNumber(customer.purchases)} vânzări
                        {customer.idno ? ` · IDNO ${customer.idno}` : ""}
                        <span className="sm:hidden"> · {formatMoney(customer.boughtLei)} lei</span>
                      </span>
                      {customer.notes ? (
                        <span className="mt-0.5 block max-w-xs truncate text-xs font-normal text-(--c-muted-2)">
                          {customer.notes}
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell secondary className="text-(--c-muted)">
                      {customer.phone ? (
                        phoneLink ? (
                          <a href={phoneLink} className="block font-medium text-(--c-ink-2) hover:underline">
                            {customer.phone}
                          </a>
                        ) : (
                          <span className="block">{customer.phone}</span>
                        )
                      ) : (
                        <span className="block">-</span>
                      )}
                      {customer.email ? (
                        <a href={`mailto:${customer.email}`} className="mt-0.5 block text-xs hover:underline">
                          {customer.email}
                        </a>
                      ) : null}
                    </TableCell>
                    <TableCell align="right" secondary className="tabular-nums text-(--c-muted)">
                      {customer.discountPercent ? `${customer.discountPercent}%` : "-"}
                    </TableCell>
                    <TableCell align="right" className="tabular-nums font-semibold text-(--c-ink) max-sm:hidden">
                      {formatMoney(customer.boughtLei)}
                    </TableCell>
                    <TableCell align="right" secondary className="tabular-nums text-(--c-muted)">
                      {formatMoney(customer.paidLei)}
                    </TableCell>
                    <TableCell align="right">
                      {customer.debtLei > 0 ? (
                        <StatusBadge tone="red">{formatMoney(customer.debtLei)} lei</StatusBadge>
                      ) : customer.debtLei < 0 ? (
                        <StatusBadge tone="blue">avans {formatMoney(-customer.debtLei)} lei</StatusBadge>
                      ) : (
                        <span className="tabular-nums text-(--c-muted)">—</span>
                      )}
                    </TableCell>
                    <TableCell secondary className="text-(--c-muted)">
                      {customer.lastPurchaseAt ? formatDate(customer.lastPurchaseAt) : "-"}
                    </TableCell>
                    {canModify ? (
                      <TableCell align="right">
                        <div className="flex justify-end gap-1.5">
                          <PartnerPaymentDialog
                            partnerId={customer.id}
                            partnerName={customer.name}
                            balanceLei={customer.debtLei}
                          />
                          <PartnerLedgerButton
                            partnerId={customer.id}
                            partnerName={customer.name}
                            balanceLei={customer.debtLei}
                          />
                          <RowMenu label={customer.name}>
                            <PartnerFormDialog
                              partner={toPartnerFormValue(customer)}
                              triggerKind="row"
                              triggerLabel="Editează"
                            />
                            <PartnerDeleteButton
                              partnerId={customer.id}
                              partnerName={customer.name}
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
            {data.customers.length === 0
              ? "Niciun client încă. Clienții adăugați la o vânzare apar aici."
              : "Niciun client nu corespunde căutării sau filtrului ales."}
          </div>
        ) : null}
      </div>
    </section>
  );
}

/** Profil 360° al clientului: contact rapid, date fiscale, notițe, vânzări, retururi, proforme, comenzi și încasări. */
function CustomerProfileDrawer({
  canModify,
  customer,
  detail,
  closeHref,
}: {
  canModify: boolean;
  customer: CustomerRow;
  detail: CustomerDetail;
  closeHref: string;
}) {
  const phoneLink = telHref(customer.phone);
  const debtReminder = `Bună ziua, ${customer.name}!\nVă reamintim soldul deschis de ${formatMoney(customer.debtLei)} lei la Autometal. Mulțumim!`;

  return (
    <PartnerProfileDrawer
      title={customer.name}
      subtitle={
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span>{formatNumber(customer.purchases)} vânzări</span>
          {customer.discountPercent ? <span>· discount {customer.discountPercent}%</span> : null}
          {customer.idno ? <span>· IDNO {customer.idno}</span> : null}
        </span>
      }
      closeHref={closeHref}
      actions={
        canModify ? (
          <>
            <PartnerPaymentDialog
              partnerId={customer.id}
              partnerName={customer.name}
              balanceLei={customer.debtLei}
            />
            <PartnerLedgerButton
              partnerId={customer.id}
              partnerName={customer.name}
              balanceLei={customer.debtLei}
            />
            <PartnerFormDialog
              partner={toPartnerFormValue(customer)}
              triggerKind="row"
              triggerLabel="Editează"
            />
          </>
        ) : null
      }
    >
      {/* Sumar financiar + acțiuni de contact rapid */}
      <div className="stat-strip grid grid-cols-3">
        <div className="px-4 py-3">
          <p className="text-xs text-(--c-muted-2)">Cumpărat net</p>
          <p className="mt-0.5 text-lg font-semibold tabular-nums text-(--c-ink)">
            {formatMoney(customer.boughtLei)} lei
          </p>
        </div>
        <div className="px-4 py-3">
          <p className="text-xs text-(--c-muted-2)">Plătit</p>
          <p className="mt-0.5 text-lg font-semibold tabular-nums text-(--c-green)">
            {formatMoney(customer.paidLei)} lei
          </p>
        </div>
        <div className="px-4 py-3">
          <p className="text-xs text-(--c-muted-2)">
            {customer.debtLei < 0 ? "Avans client" : "Datorie curentă"}
          </p>
          <p
            className={`mt-0.5 text-lg font-semibold tabular-nums ${
              customer.debtLei > 0
                ? "text-(--c-red)"
                : customer.debtLei < 0
                  ? "text-(--c-accent-strong)"
                  : "text-(--c-ink)"
            }`}
          >
            {formatMoney(Math.abs(customer.debtLei))} lei
          </p>
        </div>
      </div>

      {/* Contact, date fiscale și notițe interne */}
      <div className="crm-card grid gap-3 p-4 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          {phoneLink ? (
            <a
              href={phoneLink}
              className="button-secondary inline-flex items-center gap-1.5 rounded-full border border-(--c-line) bg-(--c-surface) px-3 py-1 text-xs font-medium text-(--c-ink) hover:border-(--c-line-strong)"
            >
              <Phone className="size-3.5" aria-hidden="true" /> Sună ({customer.phone})
            </a>
          ) : null}
          {customer.email ? (
            <a
              href={`mailto:${customer.email}`}
              className="button-secondary inline-flex items-center gap-1.5 rounded-full border border-(--c-line) bg-(--c-surface) px-3 py-1 text-xs font-medium text-(--c-ink) hover:border-(--c-line-strong)"
            >
              <Mail className="size-3.5" aria-hidden="true" /> {customer.email}
            </a>
          ) : null}
          {customer.debtLei > 0 ? (
            <CopyMessage
              label="Memento datorie (Viber)"
              phone={customer.phone}
              text={debtReminder}
            />
          ) : null}
          <Link
            href={`/crm/documente?partner=${customer.id}`}
            className="button-secondary ml-auto inline-flex items-center gap-1.5 rounded-full border border-(--c-line) bg-(--c-surface) px-3 py-1 text-xs font-medium text-(--c-accent-strong) hover:border-(--c-line-strong)"
          >
            Toate documentele →
          </Link>
        </div>

        <dl className="grid gap-x-6 gap-y-2 border-t border-(--c-line-2) pt-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <dt className="text-(--c-muted-2)">IDNO / Cod TVA</dt>
            <dd className="mt-0.5 font-medium text-(--c-ink)">
              {formatText(customer.idno)}
              {customer.vatCode ? ` · TVA ${customer.vatCode}` : ""}
            </dd>
          </div>
          <div>
            <dt className="text-(--c-muted-2)">IBAN / Bancă</dt>
            <dd className="mt-0.5 font-mono text-[11px] text-(--c-ink)">
              {customer.iban ?? "—"}
              {customer.bankName ? ` (${customer.bankName})` : ""}
            </dd>
          </div>
          <div>
            <dt className="text-(--c-muted-2)">Adresă</dt>
            <dd className="mt-0.5 text-(--c-ink)">{formatText(customer.address)}</dd>
          </div>
        </dl>

        {customer.notes ? (
          <div className="rounded-xl border border-(--c-amber-line) bg-(--c-amber-soft) px-3 py-2 text-xs text-(--c-amber)">
            <span className="font-semibold">Notiță internă:</span> {customer.notes}
          </div>
        ) : null}
      </div>

      {/* Proforme și Comenzi externe */}
      {detail.proformas.length > 0 || detail.externalOrders.length > 0 ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {detail.proformas.length > 0 ? (
            <div className="crm-card p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-(--c-ink)">
                  Conturi de plată ({detail.proformas.length})
                </h3>
                <Link href="/crm/conturi-plata" className="text-xs font-medium text-(--c-accent-strong) hover:underline">
                  Deschide →
                </Link>
              </div>
              <ul className="mt-2.5 grid gap-2 text-xs">
                {detail.proformas.map((acc) => (
                  <li key={acc.id} className="flex items-center justify-between gap-2 border-t border-(--c-line-2) pt-2 first:border-0 first:pt-0">
                    <div>
                      <span className="font-semibold text-(--c-ink)">Proformă #{acc.number}</span>
                      <span className="ml-1.5 text-(--c-muted)">{formatDate(acc.issueDate)}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge
                        tone={
                          acc.cancelledAt
                            ? "gray"
                            : acc.paidAt && acc.fulfilledAt
                              ? "green"
                              : acc.paidAt
                                ? "blue"
                                : "amber"
                        }
                      >
                        {acc.cancelledAt
                          ? "Anulat"
                          : acc.paidAt && acc.fulfilledAt
                            ? "Finalizat"
                            : acc.paidAt
                              ? "De predat"
                              : acc.fulfilledAt
                                ? "Predat, neachitat"
                                : "Neachitat"}
                      </StatusBadge>
                      <span className="font-semibold tabular-nums text-(--c-ink)">
                        {formatMoney(acc.totalGross)} lei
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {detail.externalOrders.length > 0 ? (
            <div className="crm-card p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-(--c-ink)">
                  Comenzi la furnizori ({detail.externalOrders.length})
                </h3>
                <Link href="/crm/la-comanda" className="text-xs font-medium text-(--c-accent-strong) hover:underline">
                  Deschide →
                </Link>
              </div>
              <ul className="mt-2.5 grid gap-2 text-xs">
                {detail.externalOrders.map((ord) => (
                  <li key={ord.id} className="flex items-center justify-between gap-2 border-t border-(--c-line-2) pt-2 first:border-0 first:pt-0">
                    <div className="min-w-0">
                      <span className="font-semibold text-(--c-ink)">#{ord.number}</span>{" "}
                      <span className="text-(--c-ink-2)">{ord.productName}</span>{" "}
                      <span className="text-(--c-muted)">×{ord.quantity}</span>
                    </div>
                    <StatusBadge
                      tone={
                        ord.status === "LIVRAT"
                          ? "green"
                          : ord.status === "ANULAT"
                            ? "red"
                            : ord.status === "RECEPTIONAT"
                              ? "purple"
                              : "blue"
                      }
                    >
                      {STATUS_LABELS[ord.status]}
                    </StatusBadge>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Vânzări, Retururi și Încasări */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="crm-card p-4 lg:col-span-2">
          <h3 className="text-sm font-semibold text-(--c-ink)">
            Vânzări recente ({detail.sales.length})
          </h3>
          {detail.sales.length === 0 ? (
            <p className="mt-2 text-sm text-(--c-muted)">Nicio vânzare înregistrată.</p>
          ) : (
            <ul className="mt-2.5 grid gap-3">
              {detail.sales.map((sale) => (
                <li key={sale.id} className="border-t border-(--c-line-2) pt-3 first:border-0 first:pt-0">
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="font-semibold text-(--c-ink)">
                      Vânzare #{sale.number}
                    </span>
                    <span className="tabular-nums font-semibold text-(--c-ink)">
                      {formatMoney(sale.totalLei)} lei
                    </span>
                  </div>
                  <p className="text-xs text-(--c-muted)">
                    {formatDate(sale.documentDate)} · {salePaymentMethodLabel(sale.paymentMethod)}
                    {sale.discountPercent ? ` · -${Number(sale.discountPercent)}%` : ""}
                  </p>
                  <ul className="mt-1 grid gap-0.5 text-xs text-(--c-muted)">
                    {sale.lines.map((line) => (
                      <li key={line.id} className="flex justify-between gap-3">
                        <span>
                          {line.product
                            ? productLineLabel(line.product)
                            : `${line.externalCode ? `${line.externalCode} · ` : ""}${line.externalName ?? "Piesă externă"}`}
                        </span>
                        <span className="shrink-0 tabular-nums">
                          {formatNumber(line.quantity)} × {formatMoney(line.unitPriceEuro)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          )}

          {detail.returns.length > 0 ? (
            <div className="mt-4 border-t border-(--c-line) pt-3">
              <h4 className="text-xs font-semibold text-(--c-muted-2)">
                Retururi ({detail.returns.length})
              </h4>
              <ul className="mt-2 grid gap-2 text-xs">
                {detail.returns.map((ret) => (
                  <li key={ret.id} className="flex items-baseline justify-between gap-2">
                    <span className="text-(--c-ink-2)">
                      <span className="font-semibold">Retur #{ret.number}</span> · {formatDate(ret.documentDate)}
                    </span>
                    <span className="font-semibold tabular-nums text-(--c-green)">
                      −{formatMoney(ret.totalLei)} lei
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        <div className="crm-card p-4">
          <h3 className="text-sm font-semibold text-(--c-ink)">
            Încasări ({detail.payments.length})
          </h3>
          {detail.payments.length === 0 ? (
            <p className="mt-2 text-sm text-(--c-muted)">Nicio încasare scrisă.</p>
          ) : (
            <ul className="mt-2.5 grid gap-2 text-sm">
              {detail.payments.map((payment) => (
                <li key={payment.id} className="flex items-baseline justify-between gap-3 border-t border-(--c-line-2) pt-2 first:border-0 first:pt-0">
                  <span className="text-xs text-(--c-muted)">
                    {formatDate(payment.paidAt)}
                    {payment.notes ? (
                      <span className="block text-(--c-ink-2)">{payment.notes}</span>
                    ) : null}
                  </span>
                  <span className="tabular-nums font-semibold text-(--c-green)">
                    {formatMoney(payment.amount)} lei
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </PartnerProfileDrawer>
  );
}

const cardTones: PastelTone[] = ["green", "blue", "lilac", "yellow"];

function ClientsOverview({
  customers,
  searchQuery,
  activeFilter,
}: {
  customers: CustomerRow[];
  searchQuery: string;
  activeFilter: ClientFilter;
}) {
  const debtors = customers.filter((one) => one.debtLei > 0).sort((a, b) => b.debtLei - a.debtLei);
  const totalDebt = sum(debtors, (one) => one.debtLei);
  const totalBought = sum(customers, (one) => one.boughtLei);
  const top = [...customers]
    .filter((one) => one.boughtLei > 0)
    .sort((a, b) => b.boughtLei - a.boughtLei)
    .slice(0, 4);
  const restDebt = sum(debtors.slice(3), (one) => one.debtLei);
  const segmentTones: PastelTone[] = ["red", "yellow", "blue"];

  return (
    <>
      <HeroPanel
        label="De încasat de la clienți"
        value={`${formatMoney(totalDebt)} lei`}
        note={
          debtors.length > 0
            ? `de la ${formatNumber(debtors.length)} ${debtors.length === 1 ? "client" : "clienți"}`
            : "nimeni nu datorează"
        }
        segments={[
          ...debtors.slice(0, 3).map((one, index) => ({
            label: one.name,
            value: `${formatMoney(one.debtLei)} lei`,
            amount: one.debtLei,
            tone: segmentTones[index],
          })),
          ...(restDebt > 0
            ? [{ label: "Alții", value: `${formatMoney(restDebt)} lei`, amount: restDebt, tone: "gray" as const }]
            : []),
        ]}
        stats={[
          { label: "Clienți", value: formatNumber(customers.length), icon: Users, tone: "blue" },
          { label: "Cumpărat total", value: `${formatMoney(totalBought)} lei`, icon: ShoppingBag, tone: "green" },
          { label: "Plătit total", value: `${formatMoney(sum(customers, (one) => one.paidLei))} lei`, icon: Wallet, tone: "lilac" },
        ]}
      />
      {top.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {top.map((customer, index) => (
            <Link
              key={customer.id}
              href={buildClientiHref({ q: searchQuery, filtru: activeFilter, client: customer.id })}
              scroll={false}
              className="rounded-[1.25rem] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--c-accent)"
            >
              <PastelCard
                tone={cardTones[index]}
                title={customer.name}
                subtitle={`${formatNumber(customer.purchases)} vânzări`}
                value={`${formatMoney(customer.boughtLei)} lei`}
                progress={totalBought > 0 ? customer.boughtLei / totalBought : 0}
                footer={
                  <span className="flex items-center justify-between gap-2">
                    <span>
                      {totalBought > 0 ? Math.round((customer.boughtLei / totalBought) * 100) : 0}% din vânzările pe clienți
                    </span>
                    {customer.debtLei > 0 ? (
                      <StatusBadge tone="red">datorează {formatMoney(customer.debtLei)}</StatusBadge>
                    ) : customer.debtLei < 0 ? (
                      <StatusBadge tone="blue">avans {formatMoney(-customer.debtLei)}</StatusBadge>
                    ) : (
                      <StatusBadge tone="green">la zi</StatusBadge>
                    )}
                  </span>
                }
              />
            </Link>
          ))}
        </div>
      ) : null}
    </>
  );
}

function sum<T>(items: T[], pick: (item: T) => number) {
  return items.reduce((total, item) => total + pick(item), 0);
}

function toPartnerFormValue(customer: CustomerRow): PartnerFormValue {
  return {
    id: customer.id,
    name: customer.name,
    kind: customer.kind,
    phone: customer.phone ?? "",
    email: customer.email ?? "",
    address: customer.address ?? "",
    idno: customer.idno ?? "",
    vatCode: customer.vatCode ?? "",
    iban: customer.iban ?? "",
    bankName: customer.bankName ?? "",
    bankCode: customer.bankCode ?? "",
    notes: customer.notes ?? "",
    discountPercent:
      customer.discountPercent === null ? "" : String(customer.discountPercent),
  };
}
