import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import {
  BadgeCheck,
  CalendarCheck,
  ClipboardList,
  Clock,
  PackageMinus,
  Phone,
  Receipt,
  Truck,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import { getTodayDashboardData, type TodayDashboardData } from "@/lib/reports/today-dashboard";
import { salePaymentMethodLabel } from "@/lib/operations/sale-payment-method";
import { CrmHeader } from "../_components/section-header";
import { requireCrmSection } from "../_components/guard";
import { telHref } from "@/lib/phone";
import {
  BandFigure,
  BandStats,
  EmptyState,
  StatusBadge,
  partToneCls,
  smallButtonCls,
} from "../_components/ui";
import { countOf, formatDate, formatMoney, formatNumber } from "../_components/format";
import { paymentTone } from "../_components/payment-parts";
import { DayRoad } from "./day-road";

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
      <CrmHeader
        section="azi"
        role={appUser.role}
        summary={<span className="first-letter:uppercase">{dayTitleFormat.format(new Date())}</span>}
        hero={
          <Suspense fallback={<div aria-hidden="true" className="skeleton-pulse mt-4 h-40 rounded-[0.375rem] bg-(--c-surface)" />}>
            <TodayBand dataPromise={dataPromise} />
          </Suspense>
        }
      >
        <BandLink href="/crm/la-comanda?nou=1" icon={Truck} label="Comandă" />
        {appUser.role === "ANGAJAT" ? null : (
          <>
            <BandLink href="/crm/retururi?nou=1" icon={Undo2} label="Retur" />
            <BandLink href="/crm/inchidere-zi" icon={CalendarCheck} label="Închidere zi" />
          </>
        )}
      </CrmHeader>
      <Suspense
        fallback={
          <div aria-busy="true" className="grid gap-4 p-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:px-6">
            <div className="skeleton-pulse h-96 rounded-[0.625rem] bg-(--c-line)" />
            <div className="skeleton-pulse h-96 rounded-[0.625rem] bg-(--c-line)" />
          </div>
        }
      >
        <TodayWork dataPromise={dataPromise} />
      </Suspense>
    </>
  );
}

function BandLink({ href, icon: Icon, label }: { href: string; icon: LucideIcon; label: string }) {
  return (
    <Link
      href={href}
      className="button-secondary inline-flex h-9 items-center gap-1.5 border border-(--c-line) bg-(--c-surface) px-3 text-sm font-medium hover:bg-(--c-hover)"
    >
      <Icon className="size-4 text-(--c-muted)" aria-hidden="true" />
      {label}
    </Link>
  );
}

/** Banii zilei pentru conducere; pentru angajat, câte lucruri îl așteaptă. */
async function TodayBand({ dataPromise }: { dataPromise: Promise<TodayDashboardData> }) {
  const data = await dataPromise;
  const { dayClose } = data;

  if (!data.canModify) {
    return (
      <div className="mt-4">
        <BandStats
          stats={[
            { label: "Vânzări azi", value: formatNumber(dayClose.salesCount) },
            {
              label: "Cererile mele în așteptare",
              value: formatNumber(data.myOperations.filter((op) => op.status === "PENDING").length),
            },
            {
              label: "Comenzi sosite, de sunat",
              value: formatNumber(data.externalOrders.arrivedCount),
              hint: data.externalOrders.inTransitCount > 0 ? `încă ${data.externalOrders.inTransitCount} pe drum` : undefined,
            },
            { label: "Proforme achitate, de predat", value: formatNumber(data.proformas.paidUnfulfilled.length) },
          ]}
        />
      </div>
    );
  }

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <BandFigure
          label="Vândut până acum"
          value={`${formatMoney(dayClose.salesTotal)} lei`}
          note={countOf(dayClose.salesCount, "o vânzare", "vânzări")}
        />
        <BandStats
          stats={[
            {
              label: "Numerar în casă",
              value: `${formatMoney(dayClose.cashInHand)} lei`,
              hint:
                dayClose.collectedFromPartners > 0
                  ? `cu ${formatMoney(dayClose.collectedFromPartners)} lei din datorii vechi`
                  : undefined,
            },
            {
              label: "După retururi",
              value: `${formatMoney(dayClose.netLei)} lei`,
              hint: dayClose.returnsCount > 0 ? `${countOf(dayClose.returnsCount, "un retur", "retururi")}, ${formatMoney(dayClose.returnsLei)} lei` : "fără retururi",
            },
            {
              label: "Datorii clienți",
              value: `${formatMoney(data.receivables.totalLei)} lei`,
              hint: data.receivables.debtorsCount > 0 ? countOf(data.receivables.debtorsCount, "un client", "clienți") : "nicio datorie",
            },
          ]}
        />
      </div>
      <DayRoad sales={dayClose.sales} methods={dayClose.methods} usualLei={data.usualDayLei} />
    </div>
  );
}

async function TodayWork({ dataPromise }: { dataPromise: Promise<TodayDashboardData> }) {
  const data = await dataPromise;
  return (
    <div
      className={`motion-page grid items-start gap-4 p-4 lg:px-6 ${
        data.canModify ? "lg:grid-cols-2 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)_21rem]" : "lg:grid-cols-[minmax(0,1fr)_24rem]"
      }`}
    >
      <ToDo data={data} />
      {data.canModify ? <ToCollect data={data} /> : null}
      <DayLog data={data} />
    </div>
  );
}

type Task = {
  key: string;
  icon: LucideIcon;
  title: string;
  count: number;
  /** Cum se numește în rândul „nimic la…", când n-are nimic. */
  idle: string;
  href: string;
  link: string;
  rows: ReactNode;
};

/** O singură listă cu tot ce așteaptă un om; ce n-are nimic se strânge într-un rând. */
function ToDo({ data }: { data: TodayDashboardData }) {
  const { paidUnfulfilled, overdue } = data.proformas;
  const tasks: Task[] = [
    data.canReview
      ? {
          key: "aprobari",
          icon: BadgeCheck,
          title: "De aprobat",
          count: data.pendingApprovalsCount,
          idle: "aprobări",
          href: "/crm/aprobari",
          link: "Toate cererile",
          rows: data.pendingApprovals.map((item) => (
            <TaskRow
              key={item.id}
              title={item.summary}
              detail={`${item.requestedByName ?? "Angajat"}, ${formatDate(item.createdAt)}`}
              action={<Link href="/crm/aprobari" className={smallButtonCls}>Verifică</Link>}
            />
          )),
        }
      : {
          key: "cereri",
          icon: Clock,
          title: "Cererile mele",
          count: data.myOperations.length,
          idle: "cererile tale",
          href: "/crm/vanzari",
          link: "Vezi vânzările",
          rows: data.myOperations.map((item) => (
            <TaskRow
              key={item.id}
              title={item.summary}
              detail={item.status === "REJECTED" && item.reviewNote ? `Motiv: ${item.reviewNote}` : formatDate(item.createdAt)}
              urgent={item.status === "REJECTED"}
              action={
                <StatusBadge tone={item.status === "REJECTED" ? "red" : "blue"}>
                  {item.status === "REJECTED" ? "Respinsă" : "În așteptare"}
                </StatusBadge>
              }
            />
          )),
        },
    {
      key: "sosite",
      icon: Truck,
      title: "Piese sosite, de sunat clientul",
      count: data.externalOrders.arrivedCount,
      idle: "comenzi sosite",
      href: "/crm/la-comanda",
      link: data.externalOrders.toQuoteCount > 0 ? `Încă ${data.externalOrders.toQuoteCount} de ofertat` : "Toate comenzile",
      rows: data.externalOrders.arrived.map((order) => {
        const call = order.customerPhone ? telHref(order.customerPhone) : null;
        return (
          <TaskRow
            key={order.id}
            title={`${order.partDescription}${order.quantity > 1 ? ` × ${order.quantity}` : ""}`}
            detail={[
              order.customerName,
              order.partCode,
              order.quotedPriceLei !== null ? `${formatMoney(order.quotedPriceLei * order.quantity)} lei` : null,
            ].filter(Boolean).join(", ")}
            action={
              <>
                {call ? (
                  <a href={call} className={smallButtonCls} title={`Sună ${order.customerPhone}`}>
                    <Phone className="text-(--c-green)" aria-hidden="true" /> Sună
                  </a>
                ) : null}
                {/* Comanda o predă doar directorul; angajatul o deschide și sună clientul. */}
                <Link href={`/crm/la-comanda?q=${encodeURIComponent(String(order.number))}`} className={smallButtonCls}>
                  {data.canModify ? "Predă" : "Deschide"}
                </Link>
              </>
            }
          />
        );
      }),
    },
    {
      key: "predat",
      icon: Receipt,
      title: "Proforme achitate, de predat marfa",
      count: paidUnfulfilled.length,
      idle: "proforme de predat",
      href: "/crm/conturi-plata",
      link: "Toate proformele",
      rows: paidUnfulfilled.map((account) => (
        <TaskRow
          key={account.id}
          title={`Proforma #${account.number}, ${account.customerName}`}
          detail={`${formatMoney(account.totalGrossLei)} lei${account.paidAt ? `, achitată pe ${formatDate(account.paidAt)}` : ""}`}
          action={<Link href={`/crm/conturi-plata?q=${account.number}`} className={smallButtonCls}>Predă marfa</Link>}
        />
      )),
    },
    ...(data.canModify
      ? []
      : [
          {
            key: "restante",
            icon: Receipt,
            title: "Proforme trecute de termen",
            count: overdue.length,
            idle: "proforme întârziate",
            href: "/crm/conturi-plata",
            link: `${data.proformas.unpaidCount} neachitate în total`,
            rows: <OverdueRows accounts={overdue} />,
          },
        ]),
    ...(data.canModify
      ? [
          {
            key: "de-adus",
            icon: ClipboardList,
            title: "De adus în 110A",
            count: data.inventory.restockProductsCount,
            idle: "raftul din 110A",
            href: "/crm/de-adus",
            link: "Deschide lista",
            rows: (
              <TaskRow
                title={countOf(data.inventory.restockPiecesCount, "O bucată vândută de pe raft", "bucăți vândute de pe raft")}
                detail="Raftul din 110A se umple la loc din depozit."
              />
            ),
          },
          {
            key: "stoc",
            icon: PackageMinus,
            title: "Stoc sub prag",
            count: data.inventory.lowStockCount,
            idle: "stoc sub prag",
            href: "/crm/de-comandat",
            link: "Ce e de comandat",
            rows: (
              <TaskRow
                title={countOf(data.inventory.lowStockCount, "O piesă din catalog se termină sau s-a terminat", "piese din catalog se termină sau s-au terminat")}
                detail="Cele vândute recent sunt deja grupate pe furnizor."
              />
            ),
          },
        ]
      : []),
  ];
  const waiting = tasks.filter((task) => task.count > 0);
  const idle = tasks.filter((task) => task.count === 0);

  return (
    <section className="crm-card overflow-hidden" aria-labelledby="de-facut">
      <h2 id="de-facut" className="v-display px-4 pb-1 pt-3 text-xl">De făcut</h2>
      {waiting.length === 0 ? (
        <EmptyState title="Totul e la zi">Când sosește o comandă, se cere o aprobare sau trece un termen, apare aici.</EmptyState>
      ) : (
        waiting.map(({ key, icon: Icon, title, count, href, link, rows }) => (
          <div key={key} className="grid gap-x-6 gap-y-1.5 border-t border-(--c-line-2) px-4 py-3 md:grid-cols-[12.5rem_minmax(0,1fr)]">
            <div className="flex gap-2.5">
              <Icon className="mt-0.5 size-4 shrink-0 text-(--c-accent)" aria-hidden="true" />
              <div className="min-w-0 text-sm">
                <h3 className="font-semibold leading-snug">
                  {title} <span className="whitespace-nowrap font-normal text-(--c-muted)">({formatNumber(count)})</span>
                </h3>
                <Link href={href} className="text-(--c-accent-strong) underline-offset-4 hover:underline">{link}</Link>
              </div>
            </div>
            <ul className="divide-y divide-(--c-line-2) text-sm">{rows}</ul>
          </div>
        ))
      )}
      {waiting.length > 0 && idle.length > 0 ? (
        <p className="border-t border-(--c-line-2) bg-(--c-surface-2) px-4 py-2 text-sm text-(--c-muted)">
          La zi: {idle.map((task) => task.idle).join(", ")}.
        </p>
      ) : null}
    </section>
  );
}

function OverdueRows({ accounts }: { accounts: TodayDashboardData["proformas"]["overdue"] }) {
  return accounts.map((account) => (
    <TaskRow
      key={account.id}
      title={`Proforma #${account.number}, ${account.customerName}`}
      detail={`${formatMoney(account.totalGrossLei)} lei${account.dueDate ? `, scadentă pe ${formatDate(account.dueDate)}` : ""}`}
      urgent
      action={<Link href={`/crm/conturi-plata?q=${account.number}`} className={smallButtonCls}>Deschide</Link>}
    />
  ));
}

/** Banii de primit: întâi termenele trecute, apoi cine datorează cel mai mult. */
function ToCollect({ data }: { data: TodayDashboardData }) {
  const { overdue, unpaidCount } = data.proformas;
  const { topDebtors, debtorsCount } = data.receivables;
  const most = Math.max(...topDebtors.map((debtor) => debtor.debtLei), 1);

  return (
    <section className="crm-card overflow-hidden" aria-labelledby="de-incasat">
      <h2 id="de-incasat" className="v-display px-4 pb-1 pt-3 text-xl">De încasat</h2>
      {overdue.length > 0 ? (
        <div className="border-t border-(--c-line-2) px-4 py-3">
          <CollectTitle title="Proforme trecute de termen" href="/crm/conturi-plata" link={`${unpaidCount} neachitate`} />
          <ul className="divide-y divide-(--c-line-2) text-sm"><OverdueRows accounts={overdue} /></ul>
        </div>
      ) : null}
      {topDebtors.length > 0 ? (
        <div className="border-t border-(--c-line-2) px-4 py-3">
          <CollectTitle
            title={debtorsCount > topDebtors.length ? `Primii ${topDebtors.length} datornici` : "Datornici"}
            href="/crm/clienti?filtru=datorie"
            link={debtorsCount > topDebtors.length ? `Toți ${formatNumber(debtorsCount)}` : "Vezi clienții"}
          />
          <ul className="grid gap-3 pt-1 text-sm">
            {topDebtors.map((debtor) => {
              const call = debtor.phone ? telHref(debtor.phone) : null;
              return (
                <li key={debtor.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1">
                  <Link href={`/crm/clienti?client=${debtor.id}`} className="truncate font-medium underline-offset-4 hover:underline">
                    {debtor.name}
                  </Link>
                  <span className="text-right font-semibold tabular-nums">{formatMoney(debtor.debtLei)} lei</span>
                  <span className="crm-bar" aria-hidden="true">
                    <span style={{ width: `${(debtor.debtLei / most) * 100}%` }} />
                  </span>
                  {call ? (
                    <a href={call} className="inline-flex items-center justify-end gap-1.5 text-(--c-accent-strong) underline-offset-4 hover:underline">
                      <Phone className="size-3.5" aria-hidden="true" /> {debtor.phone}
                    </a>
                  ) : (
                    <span className="text-(--c-muted)">fără telefon</span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
      {overdue.length === 0 && topDebtors.length === 0 ? (
        <EmptyState title="Nimeni nu are de plătit" part="p14942-1">Vânzările pe datorie și proformele trecute de termen apar aici.</EmptyState>
      ) : null}
    </section>
  );
}

function CollectTitle({ title, href, link }: { title: string; href: string; link: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 pb-1.5 text-sm">
      <h3 className="font-semibold">{title}</h3>
      <Link href={href} className="text-(--c-accent-strong) underline-offset-4 hover:underline">{link}</Link>
    </div>
  );
}

function TaskRow({ title, detail, urgent = false, action }: { title: string; detail: string; urgent?: boolean; action?: ReactNode }) {
  return (
    <li className="flex items-center justify-between gap-4 py-1.5 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1">
        <p className="text-pretty font-medium">{title}</p>
        <p className={`text-pretty ${urgent ? "text-(--c-red)" : "text-(--c-muted)"}`}>{detail}</p>
      </div>
      {action ? <div className="flex shrink-0 items-center gap-2">{action}</div> : null}
    </li>
  );
}

/** Ziua, de la ultima mișcare înapoi. Culoarea punctului e metoda de plată, ca pe drum. */
function DayLog({ data }: { data: TodayDashboardData }) {
  const { sales, returnDocs } = data.dayClose;
  const moves = [
    ...sales.map((sale) => ({ ...sale, key: `v${sale.id}`, name: `Vânzarea #${sale.number}`, sign: 1 })),
    ...returnDocs.map((ret) => ({ ...ret, key: `r${ret.id}`, name: `Returul #${ret.number}`, sign: -1 })),
  ].toSorted((a, b) => b.time.localeCompare(a.time));

  return (
    <section className="crm-card overflow-hidden" aria-labelledby="miscari">
      <div className="flex items-baseline justify-between gap-3 px-4 pb-2 pt-3">
        <h2 id="miscari" className="v-display text-xl">Mișcările zilei</h2>
        <Link
          href={data.canModify ? "/crm/inchidere-zi" : "/crm/vanzari"}
          className="text-sm text-(--c-accent-strong) underline-offset-4 hover:underline"
        >
          {data.canModify ? "Închiderea de zi" : "Toate vânzările"}
        </Link>
      </div>
      {moves.length === 0 ? (
        <EmptyState title="Nicio vânzare încă" part="p41702-1" action={<Link href="/crm/vanzari?nou=1" className={smallButtonCls}>Înregistrează prima vânzare</Link>} />
      ) : (
        <ol className="crm-log pb-2 text-sm">
          {moves.map((move) => (
            <li key={move.key} className="grid grid-cols-[3rem_0.625rem_minmax(0,1fr)_auto] items-start gap-x-3 px-4 py-1.5">
              <time className="tabular-nums text-(--c-muted)">{move.time}</time>
              <span className={`crm-log-dot ${move.sign < 0 ? partToneCls.red : partToneCls[paymentTone(move.paymentMethod)]}`} aria-hidden="true" />
              <span className="min-w-0">
                <span className="block font-medium">{move.name}</span>
                <span className="block truncate text-(--c-muted)">
                  {move.partnerName ?? "client la tejghea"}, {salePaymentMethodLabel(move.paymentMethod).toLowerCase()}
                </span>
              </span>
              <span className={`text-right font-semibold tabular-nums ${move.sign < 0 ? "text-(--c-red)" : ""}`}>
                {move.sign < 0 ? "−" : ""}
                {formatMoney(move.totalLei)} lei
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
