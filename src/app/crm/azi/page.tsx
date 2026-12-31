import Link from "next/link";
import { Suspense } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Banknote,
  CalendarCheck,
  ClipboardList,
  Clock,
  PackageMinus,
  PackagePlus,
  PackageSearch,
  Phone,
  Plus,
  Receipt,
  Scale,
  ShoppingCart,
  Truck,
  Undo2,
  Wallet,
} from "lucide-react";
import { getTodayDashboardData, type TodayDashboardData } from "@/lib/reports/today-dashboard";
import { salePaymentMethodLabel } from "@/lib/operations/sale-payment-method";
import { CrmHeader } from "../_components/section-header";
import { requireCrmSection } from "../_components/guard";
import { telHref } from "@/lib/phone";
import {
  DailyMetric,
  HeroPanel,
  StatusBadge,
  TableCell,
  TableHead,
  WorkspaceSkeleton,
} from "../_components/ui";
import { formatDate, formatMoney, formatNumber } from "../_components/format";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const dayTitleFormat = new Intl.DateTimeFormat("ro-MD", {
  timeZone: "Europe/Chisinau",
  weekday: "long",
  day: "numeric",
  month: "long",
});

export default async function TodayPage() {
  const appUser = await requireCrmSection("azi");
  const dataPromise = getTodayDashboardData({
    id: appUser.id,
    role: appUser.role,
    name: appUser.name,
  });

  return (
    <>
      <CrmHeader section="azi" role={appUser.role}>
        <Link
          href="/crm/vanzari?nou=1"
          className="button-primary inline-flex h-9 items-center gap-1.5 rounded-md bg-(--c-accent) px-3.5 text-sm font-semibold text-white hover:bg-(--c-accent-hover)"
        >
          <Plus className="size-4" aria-hidden="true" /> Vânzare nouă
        </Link>
      </CrmHeader>
      <Suspense fallback={<WorkspaceSkeleton cards={4} rows={6} />}>
        <Loader dataPromise={dataPromise} userName={appUser.name} />
      </Suspense>
    </>
  );
}

async function Loader({
  dataPromise,
  userName,
}: {
  dataPromise: Promise<TodayDashboardData>;
  userName: string | null;
}) {
  const data = await dataPromise;
  return <TodayWorkspace data={data} userName={userName} />;
}

function TodayWorkspace({
  data,
  userName,
}: {
  data: TodayDashboardData;
  userName: string | null;
}) {
  const todayDate = new Date(`${data.todayKey}T12:00:00`);
  const { dayClose } = data;
  const firstName = userName?.trim().split(/\s+/)[0] ?? null;

  return (
    <section className="motion-page grid grid-cols-1 gap-4 p-4 lg:px-6 lg:py-3">
      {/* Scurtături operaționale de 1 click */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-(--c-line) bg-(--c-surface) px-3.5 py-2.5">
        <div className="text-sm">
          <span className="font-semibold text-(--c-ink)">
            {firstName ? `Salut, ${firstName}!` : "Panou operațional"}
          </span>{" "}
          <span className="capitalize text-(--c-muted)">{dayTitleFormat.format(todayDate)}</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <QuickActionLink href="/crm/produse" icon={PackageSearch} label="Catalog piese" />
          <QuickActionLink href="/crm/vanzari?nou=1" icon={ShoppingCart} label="Vânzare" primary />
          <QuickActionLink href="/crm/conturi-plata" icon={Receipt} label="Proforme" />
          <QuickActionLink href="/crm/la-comanda?nou=1" icon={Truck} label="Comandă furnizor" />
          {data.canModify ? (
            <>
              <QuickActionLink href="/crm/receptii" icon={PackagePlus} label="Recepție" />
              <QuickActionLink href="/crm/retururi?nou=1" icon={Undo2} label="Retur" />
              <QuickActionLink href="/crm/inchidere-zi" icon={CalendarCheck} label="Închidere zi" />
            </>
          ) : null}
        </div>
      </div>

      {/* Pulsul financiar (ADMIN/DIRECTOR) vs. Pulsul operațional (ANGAJAT) */}
      {data.canModify ? (
        <HeroPanel
          label={`Vânzări azi, ${dayTitleFormat.format(todayDate)}`}
          value={`${formatMoney(dayClose.salesTotal)} lei`}
          note={`${formatNumber(dayClose.salesCount)} vânzări înregistrate azi`}
          segments={[
            {
              label: "Numerar",
              value: `${formatMoney(dayClose.methods.cash.lei)} lei`,
              amount: dayClose.methods.cash.lei,
              tone: "green" as const,
            },
            {
              label: "Card",
              value: `${formatMoney(dayClose.methods.card.lei)} lei`,
              amount: dayClose.methods.card.lei,
              tone: "blue" as const,
            },
            {
              label: "Transfer",
              value: `${formatMoney(dayClose.methods.transfer.lei)} lei`,
              amount: dayClose.methods.transfer.lei,
              tone: "lilac" as const,
            },
            {
              label: "Pe credit",
              value: `${formatMoney(dayClose.methods.credit.lei)} lei`,
              amount: dayClose.methods.credit.lei,
              tone: "yellow" as const,
            },
          ].filter((seg) => seg.amount > 0)}
          stats={[
            {
              label: "Bani în casă (numerar)",
              value: `${formatMoney(dayClose.cashInHand)} lei`,
              hint:
                dayClose.collectedFromPartners > 0
                  ? `include +${formatMoney(dayClose.collectedFromPartners)} lei datorii încasate`
                  : "sertar numerar azi",
              icon: Banknote,
              tone: "green",
            },
            {
              label: "Net azi (după retururi)",
              value: `${formatMoney(dayClose.netLei)} lei`,
              hint:
                dayClose.returnsCount > 0
                  ? `${dayClose.returnsCount} retururi (−${formatMoney(dayClose.returnsLei)} lei)`
                  : "fără retururi azi",
              icon: Scale,
              tone: "blue",
            },
            {
              label: "Datorii clienți (total)",
              value: `${formatMoney(data.receivables.totalLei)} lei`,
              hint:
                data.receivables.debtorsCount > 0
                  ? `${formatNumber(data.receivables.debtorsCount)} clienți cu sold deschis`
                  : "nicio datorie restantă",
              icon: Wallet,
              tone: data.receivables.totalLei > 0 ? "yellow" : "gray",
            },
          ]}
        />
      ) : (
        <div className="stat-strip grid grid-cols-2 lg:grid-cols-4">
          <DailyMetric
            icon={ShoppingCart}
            label="Vânzări în magazin azi"
            value={formatNumber(dayClose.salesCount)}
            hint="documente confirmate"
          />
          <DailyMetric
            icon={Clock}
            label="Cererile mele în așteptare"
            value={formatNumber(data.myOperations.filter((op) => op.status === "PENDING").length)}
            hint="la aprobare director"
          />
          <DailyMetric
            icon={Truck}
            label="Comenzi sosite (de sunat)"
            value={formatNumber(data.externalOrders.arrivedCount)}
            hint={
              data.externalOrders.inTransitCount > 0
                ? `+ ${data.externalOrders.inTransitCount} pe drum`
                : "gata de predare"
            }
          />
          <DailyMetric
            icon={Receipt}
            label="Proforme achitate de predat"
            value={formatNumber(data.proformas.paidUnfulfilled.length)}
            hint={`${formatNumber(data.proformas.unpaidCount)} neachitate`}
          />
        </div>
      )}

      {/* Grilele „De rezolvat acum" */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* 1. Aprobări (Director/Admin) sau Cererile mele (Angajat) */}
        {data.canReview ? (
          <ActionCard
            title="Cereri de aprobat"
            icon={BadgeCheck}
            badge={data.pendingApprovalsCount}
            badgeTone={data.pendingApprovalsCount > 0 ? "amber" : "green"}
            href="/crm/aprobari"
            linkLabel="Toate aprobările"
            empty="Nicio operațiune nu așteaptă aprobare."
            isEmpty={data.pendingApprovals.length === 0}
          >
            <ul className="divide-y divide-(--c-line-2) text-sm">
              {data.pendingApprovals.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-(--c-ink)">{item.summary}</p>
                    <p className="text-xs text-(--c-muted)">
                      {item.requestedByName ?? "Angajat"} · {formatDate(item.createdAt)}
                    </p>
                  </div>
                  <Link
                    href="/crm/aprobari"
                    className="shrink-0 rounded-md border border-(--c-accent-line) bg-(--c-accent-soft) px-2.5 py-1 text-xs font-semibold text-(--c-accent-strong) hover:bg-(--c-accent) hover:text-white"
                  >
                    Verifică
                  </Link>
                </li>
              ))}
            </ul>
          </ActionCard>
        ) : (
          <ActionCard
            title="Cererile mele recente"
            icon={Clock}
            badge={data.myOperations.length}
            badgeTone={
              data.myOperations.some((op) => op.status === "REJECTED")
                ? "red"
                : data.myOperations.length > 0
                  ? "blue"
                  : "green"
            }
            href="/crm/vanzari"
            linkLabel="Vezi vânzări"
            empty="Toate operațiunile tale au fost procesate."
            isEmpty={data.myOperations.length === 0}
          >
            <ul className="divide-y divide-(--c-line-2) text-sm">
              {data.myOperations.map((item) => (
                <li key={item.id} className="px-4 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate font-medium text-(--c-ink)">{item.summary}</p>
                    <StatusBadge tone={item.status === "REJECTED" ? "red" : "blue"}>
                      {item.status === "REJECTED" ? "Respinsă" : "În așteptare"}
                    </StatusBadge>
                  </div>
                  {item.status === "REJECTED" && item.reviewNote ? (
                    <p className="mt-1 text-xs text-(--c-red)">Motiv: {item.reviewNote}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          </ActionCard>
        )}

        {/* 2. Comenzi externe sosite (de anunțat și predat clientului) */}
        <ActionCard
          title="Comenzi sosite — sună clientul"
          icon={Truck}
          badge={data.externalOrders.arrivedCount}
          badgeTone={data.externalOrders.arrivedCount > 0 ? "green" : "gray"}
          href="/crm/la-comanda"
          linkLabel={
            data.externalOrders.toQuoteCount > 0
              ? `Comenzi (${data.externalOrders.toQuoteCount} de ofertat)`
              : "Toate comenzile"
          }
          empty={
            data.externalOrders.toQuoteCount > 0 || data.externalOrders.inTransitCount > 0
              ? `Nicio piesă sosită pe raft acum (${data.externalOrders.toQuoteCount} de ofertat, ${data.externalOrders.inTransitCount} pe drum).`
              : "Nicio comandă externă sosită în așteptarea clientului."
          }
          isEmpty={data.externalOrders.arrived.length === 0}
        >
          <ul className="divide-y divide-(--c-line-2) text-sm">
            {data.externalOrders.arrived.map((order) => {
              const call = order.customerPhone ? telHref(order.customerPhone) : null;
              return (
                <li key={order.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-(--c-ink)">
                      #{order.number} · {order.customerName}
                    </p>
                    <p className="truncate text-xs text-(--c-muted)">
                      {order.partCode ? `${order.partCode} · ` : ""}
                      {order.partDescription} ({order.quantity} buc.)
                      {order.quotedPriceLei !== null
                        ? ` · ${formatMoney(order.quotedPriceLei * order.quantity)} lei`
                        : ""}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {call ? (
                      <a
                        href={call}
                        className="inline-flex items-center gap-1 rounded-md border border-(--c-line) bg-(--c-surface) px-2 py-1 text-xs font-semibold text-(--c-ink) hover:bg-(--c-hover)"
                        title={`Sună ${order.customerPhone}`}
                      >
                        <Phone className="size-3.5 text-(--c-green)" aria-hidden="true" />
                        Sună
                      </a>
                    ) : null}
                    <Link
                      href={`/crm/la-comanda?q=${encodeURIComponent(String(order.number))}`}
                      className="rounded-md bg-(--c-green-soft) px-2 py-1 text-xs font-semibold text-(--c-green) hover:opacity-90"
                    >
                      Predă
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        </ActionCard>

        {/* 3. Conturi de plată (achitate de predat + scadente) */}
        <ActionCard
          title="Proforme de predat sau scadente"
          icon={Receipt}
          badge={data.proformas.paidUnfulfilled.length + data.proformas.overdue.length}
          badgeTone={
            data.proformas.overdue.length > 0
              ? "red"
              : data.proformas.paidUnfulfilled.length > 0
                ? "amber"
                : "gray"
          }
          href="/crm/conturi-plata"
          linkLabel={`Toate (${data.proformas.unpaidCount} neachitate)`}
          empty="Nicio proformă restantă sau achitată fără marfă predată."
          isEmpty={
            data.proformas.paidUnfulfilled.length === 0 && data.proformas.overdue.length === 0
          }
        >
          <ul className="divide-y divide-(--c-line-2) text-sm">
            {data.proformas.paidUnfulfilled.map((acc) => (
              <li key={acc.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <div className="min-w-0">
                  <p className="truncate font-medium text-(--c-ink)">
                    Cont #{acc.number} · {acc.customerName}
                  </p>
                  <p className="text-xs text-(--c-muted)">
                    {formatMoney(acc.totalGrossLei)} lei · Achitat, așteaptă predarea pieselor
                  </p>
                </div>
                <Link
                  href={`/crm/conturi-plata?q=${encodeURIComponent(String(acc.number))}`}
                  className="shrink-0"
                >
                  <StatusBadge tone="green">Predă marfa</StatusBadge>
                </Link>
              </li>
            ))}
            {data.proformas.overdue.map((acc) => (
              <li key={acc.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <div className="min-w-0">
                  <p className="truncate font-medium text-(--c-ink)">
                    Cont #{acc.number} · {acc.customerName}
                  </p>
                  <p className="text-xs text-(--c-red)">
                    {formatMoney(acc.totalGrossLei)} lei · Scadent la{" "}
                    {acc.dueDate ? formatDate(acc.dueDate) : "—"}
                  </p>
                </div>
                <Link
                  href={`/crm/conturi-plata?q=${encodeURIComponent(String(acc.number))}`}
                  className="shrink-0"
                >
                  <StatusBadge tone="red">Scadent</StatusBadge>
                </Link>
              </li>
            ))}
          </ul>
        </ActionCard>

        {/* 4. Clienți cu datorii deschise (ADMIN/DIRECTOR) */}
        {data.canModify ? (
          <ActionCard
            title="Datorii clienți de încasat"
            icon={Wallet}
            badge={data.receivables.debtorsCount}
            badgeTone={data.receivables.debtorsCount > 0 ? "amber" : "green"}
            href="/crm/clienti?filtru=datorie"
            linkLabel="Toți datornicii"
            empty="Niciun client nu are sold restant pe credit."
            isEmpty={data.receivables.topDebtors.length === 0}
          >
            <ul className="divide-y divide-(--c-line-2) text-sm">
              {data.receivables.topDebtors.map((debtor) => {
                const call = debtor.phone ? telHref(debtor.phone) : null;
                return (
                  <li key={debtor.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                    <div className="min-w-0">
                      <Link
                        href={`/crm/clienti?client=${debtor.id}`}
                        className="block truncate font-medium text-(--c-ink) hover:text-(--c-accent-strong) hover:underline"
                      >
                        {debtor.name}
                      </Link>
                      {debtor.phone ? (
                        <p className="text-xs text-(--c-muted)">{debtor.phone}</p>
                      ) : null}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {call ? (
                        <a
                          href={call}
                          className="grid size-7 place-items-center rounded-md border border-(--c-line) text-(--c-muted) hover:bg-(--c-hover) hover:text-(--c-ink)"
                          title={`Sună ${debtor.phone}`}
                        >
                          <Phone className="size-3.5" aria-hidden="true" />
                        </a>
                      ) : null}
                      <Link
                        href={`/crm/clienti?client=${debtor.id}`}
                        className="font-semibold tabular-nums text-(--c-red) hover:underline"
                      >
                        {formatMoney(debtor.debtLei)} lei
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          </ActionCard>
        ) : null}
      </div>

      {/* Bară alertă stoc & reaprovizionare 110A pentru ADMIN / DIRECTOR */}
      {data.canModify &&
      (data.inventory.restockTasksCount > 0 || data.inventory.lowStockCount > 0) ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <Link
            href="/crm/de-adus"
            className="crm-card flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-(--c-surface-2)"
          >
            <div className="flex items-center gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-(--c-accent-soft) text-(--c-accent-strong)">
                <ClipboardList className="size-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold text-(--c-ink)">Reaprovizionare Pavilion 110A</p>
                <p className="text-xs text-(--c-muted)">
                  {data.inventory.restockTasksCount > 0
                    ? `${formatNumber(data.inventory.restockTasksCount)} repere (${formatNumber(data.inventory.restockPiecesCount)} buc. de adus din depozit)`
                    : "Coada 110A este la zi"}
                </p>
              </div>
            </div>
            <ArrowRight className="size-4 shrink-0 text-(--c-muted)" aria-hidden="true" />
          </Link>

          <Link
            href="/crm/de-comandat"
            className="crm-card flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-(--c-surface-2)"
          >
            <div className="flex items-center gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-(--c-yellow-soft) text-(--c-yellow)">
                <PackageMinus className="size-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold text-(--c-ink)">Stoc sub pragul minim</p>
                <p className="text-xs text-(--c-muted)">
                  {formatNumber(data.inventory.lowStockCount)} piese în catalog au stoc scăzut sau epuizat
                </p>
              </div>
            </div>
            <ArrowRight className="size-4 shrink-0 text-(--c-muted)" aria-hidden="true" />
          </Link>
        </div>
      ) : null}

      {/* Ultimele vânzări ale zilei */}
      <div className="overflow-hidden crm-card">
        <div className="flex items-center justify-between gap-2 border-b border-(--c-line) px-4 py-2.5">
          <h2 className="text-sm font-semibold text-(--c-ink)">
            Mișcările zilei ({formatNumber(dayClose.sales.length)} vânzări
            {dayClose.returnDocs.length > 0 ? `, ${formatNumber(dayClose.returnDocs.length)} retururi` : ""})
          </h2>
          <Link
            href={data.canModify ? "/crm/inchidere-zi" : "/crm/vanzari"}
            className="text-xs font-semibold text-(--c-accent-strong) hover:underline"
          >
            {data.canModify ? "Deschide Închiderea de zi →" : "Toate vânzările →"}
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="crm-table w-full min-w-[640px] border-collapse text-left text-sm">
            <thead className="border-b border-(--c-line) bg-(--c-surface-2)">
              <tr>
                <TableHead>Ora</TableHead>
                <TableHead>Document</TableHead>
                <TableHead secondary>Client</TableHead>
                <TableHead>Plată</TableHead>
                <TableHead align="right">Valoare</TableHead>
              </tr>
            </thead>
            <tbody>
              {dayClose.sales.length === 0 && dayClose.returnDocs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-sm text-(--c-muted)">
                    Nicio vânzare înregistrată încă azi.
                  </td>
                </tr>
              ) : (
                <>
                  {[...dayClose.sales].reverse().slice(0, 8).map((sale) => (
                    <tr
                      key={`sale-${sale.id}`}
                      className="motion-table-row border-t border-(--c-line-2) hover:bg-(--c-surface-2)"
                    >
                      <TableCell className="tabular-nums text-(--c-muted)">{sale.time}</TableCell>
                      <TableCell className="font-semibold">Vânzare #{sale.number}</TableCell>
                      <TableCell secondary className="text-(--c-muted)">
                        {sale.partnerName ?? "Client tejghea"}
                      </TableCell>
                      <TableCell>{salePaymentMethodLabel(sale.paymentMethod)}</TableCell>
                      <TableCell align="right" className="font-semibold tabular-nums">
                        {formatMoney(sale.totalLei)} lei
                      </TableCell>
                    </tr>
                  ))}
                  {dayClose.returnDocs.slice(0, 4).map((ret) => (
                    <tr
                      key={`ret-${ret.id}`}
                      className="motion-table-row border-t border-(--c-line-2) hover:bg-(--c-surface-2)"
                    >
                      <TableCell className="tabular-nums text-(--c-muted)">{ret.time}</TableCell>
                      <TableCell className="font-semibold text-(--c-red)">
                        Retur #{ret.number}
                      </TableCell>
                      <TableCell secondary className="text-(--c-muted)">
                        {ret.partnerName ?? "Client tejghea"}
                      </TableCell>
                      <TableCell>{salePaymentMethodLabel(ret.paymentMethod)}</TableCell>
                      <TableCell align="right" className="font-semibold tabular-nums text-(--c-red)">
                        −{formatMoney(ret.totalLei)} lei
                      </TableCell>
                    </tr>
                  ))}
                </>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function QuickActionLink({
  href,
  icon: Icon,
  label,
  primary = false,
}: {
  href: string;
  icon: typeof ShoppingCart;
  label: string;
  primary?: boolean;
}) {
  return (
    <Link
      href={href}
      className={
        primary
          ? "inline-flex h-8 items-center gap-1.5 rounded-full bg-(--c-accent) px-3 text-xs font-semibold text-white hover:bg-(--c-accent-hover)"
          : "inline-flex h-8 items-center gap-1.5 rounded-full border border-(--c-line) bg-(--c-surface-2) px-3 text-xs font-medium text-(--c-ink) hover:border-(--c-line-strong) hover:bg-(--c-hover)"
      }
    >
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      {label}
    </Link>
  );
}

function ActionCard({
  title,
  icon: Icon,
  badge,
  badgeTone,
  href,
  linkLabel,
  empty,
  isEmpty,
  children,
}: {
  title: string;
  icon: typeof AlertTriangle;
  badge: number;
  badgeTone: "amber" | "blue" | "gray" | "green" | "red";
  href: string;
  linkLabel: string;
  empty: string;
  isEmpty: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="overflow-hidden crm-card flex flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-(--c-line-2) px-4 py-2.5">
        <div className="flex items-center gap-2">
          <Icon className="size-4 text-(--c-muted)" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-(--c-ink)">{title}</h2>
          <StatusBadge tone={badgeTone}>{formatNumber(badge)}</StatusBadge>
        </div>
        <Link
          href={href}
          className="text-xs font-semibold text-(--c-accent-strong) hover:underline"
        >
          {linkLabel} →
        </Link>
      </div>
      {isEmpty ? (
        <div className="flex flex-1 items-center justify-center px-4 py-8 text-center text-sm text-(--c-muted)">
          {empty}
        </div>
      ) : (
        <div className="flex-1">{children}</div>
      )}
    </div>
  );
}
