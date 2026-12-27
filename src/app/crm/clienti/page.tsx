import { Suspense } from "react";
import { Mail, Phone, Search } from "lucide-react";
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
import { salePaymentMethodLabel } from "@/lib/operations/sale-payment-method";
import { STATUS_LABELS } from "@/lib/external-orders/status";
import { canWriteCatalog } from "@/lib/roles";
import { CrmHeader } from "../_components/section-header";
import { requireCrmSection } from "../_components/guard";
import { CopyMessage } from "../_components/copy-message";
import { telHref } from "@/lib/phone";
import { getPhotoOf } from "@/lib/vitrina/photos";
import { PartCell } from "../_components/part-cell";
import { PartnerFacts, PartnerProfileDrawer } from "../_components/partner-profile-drawer";
import { ShareBlocks } from "../_components/share-blocks";
import {
  BandFigure,
  BandStats,
  EmptyState,
  FilterField,
  FilterReset,
  FilterSubmit,
  FilterTabs,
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
      <CrmHeader
        section="clienti"
        role={appUser.role}
        hero={
          <Suspense fallback={<div aria-hidden="true" className="skeleton-pulse mt-4 h-36 rounded-[0.375rem] bg-(--c-surface)" />}>
            <DebtBand dataPromise={dataPromise} />
          </Suspense>
        }
      >
        {canModify ? (
          <PartnerFormDialog defaultKind="CUSTOMER" triggerLabel="Adaugă client" />
        ) : null}
      </CrmHeader>
      <Suspense fallback={<WorkspaceSkeleton rows={8} />}>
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
  const mostBought = Math.max(...data.customers.map((c) => c.boughtLei), 1);

  return (
    <section className="motion-page grid grid-cols-1 gap-3 p-4 pt-3 lg:px-6">
      {open && detail ? (
        <CustomerProfileDrawer
          canModify={canModify}
          customer={open}
          detail={detail}
          closeHref={buildClientiHref({ q: searchQuery, filtru: activeFilter })}
        />
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <FilterTabs
          label="Clienți"
          tabs={[
            { key: "toti", label: "Toți", count: searched.length },
            { key: "datorie", label: "Cu datorie", count: debtorsCount },
            { key: "discount", label: "Cu discount", count: discountCount },
          ].map((tab) => ({
            ...tab,
            href: buildClientiHref({ q: searchQuery, filtru: tab.key }),
            active: activeFilter === tab.key,
          }))}
        />
        <form action="/crm/clienti" method="get" className="flex flex-wrap items-center gap-2">
          {activeFilter !== "toti" ? <input type="hidden" name="filtru" value={activeFilter} /> : null}
          <FilterField icon={<Search />} label="Caută client" active={Boolean(searchQuery)}>
            <input
              className={`${filterControlCls} w-48 cursor-text sm:w-64`}
              name="q"
              defaultValue={searchQuery}
              placeholder="Nume, telefon, IDNO…"
            />
          </FilterField>
          <FilterSubmit label="Caută" />
          {searchQuery || activeFilter !== "toti" ? <FilterReset href="/crm/clienti" /> : null}
        </form>
      </div>

      <div className="overflow-hidden crm-card">
        {filtered.length === 0 ? (
          data.customers.length === 0 ? (
            <EmptyState title="Încă niciun client" part="p14971-1">
              Clienții apar aici singuri, când îi alegi la o vânzare, sau îi adaugi tu de sus.
            </EmptyState>
          ) : (
            <EmptyState title="Niciun client găsit" part="p14971-1">Încearcă alt nume sau alt număr de telefon.</EmptyState>
          )
        ) : (
          <table className="crm-table w-full border-collapse text-left text-sm">
            <thead className="border-b border-(--c-line-2) bg-(--c-surface-2)">
              <tr>
                <TableHead>Client</TableHead>
                <TableHead secondary>Contact</TableHead>
                <TableHead align="right" secondary>Discount</TableHead>
                <TableHead align="right" className="max-sm:hidden">Cumpărat</TableHead>
                <TableHead align="right" secondary>Plătit</TableHead>
                <TableHead align="right">Datorie</TableHead>
                <TableHead secondary>Ultima vânzare</TableHead>
                {canModify ? <TableHead align="right"><span className="sr-only">Acțiuni</span></TableHead> : null}
              </tr>
            </thead>
            <tbody>
              {filtered.map((customer) => {
                const phoneLink = telHref(customer.phone);
                return (
                  <tr
                    key={customer.id}
                    className={`motion-table-row border-t border-(--c-line-2) first:border-t-0 hover:bg-(--c-surface-2) ${
                      customer.id === openId ? "bg-(--c-hover)" : ""
                    }`}
                  >
                    <TableCell>
                      <Link
                        className="font-semibold underline-offset-4 hover:underline"
                        href={buildClientiHref({
                          q: searchQuery,
                          filtru: activeFilter,
                          client: customer.id === openId ? undefined : customer.id,
                        })}
                        scroll={false}
                      >
                        {customer.name}
                      </Link>
                      <span className="block text-xs text-(--c-muted)">
                        {countOf(customer.purchases, "o vânzare", "vânzări")}
                        {customer.idno ? <span className="max-sm:hidden">, IDNO {customer.idno}</span> : null}
                      </span>
                      {customer.notes ? <span className="block max-w-xs truncate text-xs text-(--c-muted)" title={customer.notes}>{customer.notes}</span> : null}
                    </TableCell>
                    <TableCell secondary>
                      {customer.phone ? (
                        phoneLink ? (
                          <a href={phoneLink} className="block font-medium tabular-nums underline-offset-4 hover:underline">{customer.phone}</a>
                        ) : (
                          <span className="block">{customer.phone}</span>
                        )
                      ) : null}
                      {customer.email ? (
                        <a href={`mailto:${customer.email}`} className="block text-xs text-(--c-muted) hover:underline">{customer.email}</a>
                      ) : null}
                    </TableCell>
                    <TableCell align="right" secondary className="tabular-nums text-(--c-muted)">
                      {customer.discountPercent ? `${customer.discountPercent}%` : ""}
                    </TableCell>
                    <TableCell align="right" className="min-w-40 whitespace-nowrap max-sm:hidden">
                      <span className="font-semibold tabular-nums">{formatMoney(customer.boughtLei)} lei</span>
                      <span className="crm-bar mt-1">
                        <span style={{ width: `${(Math.max(customer.boughtLei, 0) / mostBought) * 100}%` }} />
                      </span>
                    </TableCell>
                    <TableCell align="right" secondary className="whitespace-nowrap tabular-nums text-(--c-muted)">
                      {formatMoney(customer.paidLei)} lei
                    </TableCell>
                    <TableCell align="right">
                      {customer.debtLei > 0 ? (
                        <StatusBadge tone="red">{formatMoney(customer.debtLei)} lei</StatusBadge>
                      ) : customer.debtLei < 0 ? (
                        <StatusBadge tone="blue">avans {formatMoney(-customer.debtLei)} lei</StatusBadge>
                      ) : (
                        <span className="text-(--c-muted)">la zi</span>
                      )}
                    </TableCell>
                    <TableCell secondary className="whitespace-nowrap text-(--c-muted)">
                      {customer.lastPurchaseAt ? formatDate(customer.lastPurchaseAt) : ""}
                    </TableCell>
                    {canModify ? (
                      <TableCell align="right">
                        <div className="flex items-center justify-end gap-1.5">
                          <PartnerPaymentDialog compact partnerId={customer.id} partnerName={customer.name} balanceLei={customer.debtLei} />
                          <PartnerLedgerButton compact partnerId={customer.id} partnerName={customer.name} balanceLei={customer.debtLei} />
                          <RowMenu label={customer.name}>
                            <PartnerFormDialog partner={toPartnerFormValue(customer)} triggerKind="row" triggerLabel="Editează" />
                            <PartnerDeleteButton partnerId={customer.id} partnerName={customer.name} />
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

/** Profil 360° al clientului: contact rapid, date fiscale, notițe, vânzări, retururi, proforme, comenzi și încasări. */
async function CustomerProfileDrawer({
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
  const photoOf = await getPhotoOf();
  const debtReminder = `Bună ziua, ${customer.name}!\nVă reamintim soldul deschis de ${formatMoney(customer.debtLei)} lei la Autometal. Mulțumim!`;

  return (
    <PartnerProfileDrawer
      title={customer.name}
      subtitle={
        <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span>{countOf(customer.purchases, "o vânzare", "vânzări")}</span>
          {customer.discountPercent ? <span>discount {customer.discountPercent}%</span> : null}
          {customer.idno ? <span>IDNO {customer.idno}</span> : null}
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
      <div className="crm-card px-4 py-3">
        <BandStats
          stats={[
            { label: "Cumpărat net", value: `${formatMoney(customer.boughtLei)} lei` },
            { label: "Plătit", value: `${formatMoney(customer.paidLei)} lei` },
            {
              label: customer.debtLei < 0 ? "Avans client" : "Datorie curentă",
              value: (
                <span className={customer.debtLei > 0 ? "text-(--c-red)" : ""}>{formatMoney(Math.abs(customer.debtLei))} lei</span>
              ),
            },
          ]}
        />
      </div>

      {/* Contact, date fiscale și notițe interne */}
      <div className="crm-card grid gap-3 p-4 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          {phoneLink ? (
            <a
              href={phoneLink}
              className={smallButtonCls}
            >
              <Phone className="size-3.5" aria-hidden="true" /> Sună ({customer.phone})
            </a>
          ) : null}
          {customer.email ? (
            <a
              href={`mailto:${customer.email}`}
              className={smallButtonCls}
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
            className={`${smallButtonCls} ml-auto`}
          >
            Toate documentele
          </Link>
        </div>

        <PartnerFacts
          facts={[
            ["IDNO", customer.idno],
            ["Cod TVA", customer.vatCode],
            ["Adresă", customer.address],
            ["IBAN", customer.iban],
            ["Bancă", customer.bankName],
          ]}
        />

        {customer.notes ? (
          <div className="rounded-[0.375rem] border border-(--c-amber-line) bg-(--c-amber-soft) px-3 py-2 text-xs text-(--c-amber)">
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
                  Proforme ({detail.proformas.length})
                </h3>
                <Link href="/crm/conturi-plata" className="text-xs font-medium text-(--c-accent-strong) hover:underline">
                  Vezi toate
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
                  Vezi toate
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
      <div className="grid items-start gap-4 lg:grid-cols-3">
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
                    {formatDate(sale.documentDate)}, {salePaymentMethodLabel(sale.paymentMethod).toLowerCase()}
                    {sale.discountPercent ? `, discount ${Number(sale.discountPercent)}%` : ""}
                  </p>
                  <ul className="mt-2 grid gap-1.5 text-sm">
                    {sale.lines.map((line) => (
                      <li key={line.id} className="flex items-center justify-between gap-3">
                        <PartCell
                          product={line.product}
                          photoOf={photoOf}
                          code={line.product?.externalCode ?? line.externalCode}
                          name={line.product?.description ?? line.externalName}
                          quantity={line.quantity}
                        />
                        <span className="shrink-0 text-xs tabular-nums text-(--c-muted)">{formatMoney(line.unitPriceEuro)} lei</span>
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
                      <span className="font-semibold">Retur #{ret.number}</span>, {formatDate(ret.documentDate)}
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

/** Banii care trebuie să vină: suma mare și fiecare datornic, lat cât datoria lui. */
async function DebtBand({ dataPromise }: { dataPromise: Promise<CustomersData> }) {
  const { customers } = await dataPromise;
  const debtors = customers.filter((one) => one.debtLei > 0).sort((a, b) => b.debtLei - a.debtLei);
  const rest = debtors.slice(6);

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <BandFigure
          label="De încasat de la clienți"
          value={`${formatMoney(sum(debtors, (one) => one.debtLei))} lei`}
          note={
            debtors.length === 0
              ? "nimeni nu datorează"
              : `de la ${countOf(debtors.length, "un client", "clienți")}`
          }
        />
        <BandStats
          stats={[
            { label: "Clienți", value: formatNumber(customers.length) },
            { label: "Au cumpărat", value: `${formatMoney(sum(customers, (one) => one.boughtLei))} lei` },
            { label: "Au plătit", value: `${formatMoney(sum(customers, (one) => one.paidLei))} lei` },
          ]}
        />
      </div>
      <ShareBlocks
        label="Cine cât datorează"
        blocks={[
          ...debtors.slice(0, 6).map((one) => ({
            key: one.id,
            name: one.name,
            value: `${formatMoney(one.debtLei)} lei`,
            amount: one.debtLei,
            href: buildClientiHref({ client: one.id }),
          })),
          ...(rest.length > 0
            ? [
                {
                  key: "rest",
                  name: rest.length === 1 ? "încă unul" : `alți ${formatNumber(rest.length)}`,
                  value: `${formatMoney(sum(rest, (one) => one.debtLei))} lei`,
                  amount: sum(rest, (one) => one.debtLei),
                  href: buildClientiHref({ filtru: "datorie" }),
                },
              ]
            : []),
        ]}
      />
    </div>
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
