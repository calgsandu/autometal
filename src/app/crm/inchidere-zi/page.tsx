import { Suspense, type ReactNode } from "react";
import { Download, FileText } from "lucide-react";
import { SalePaymentMethodBadge } from "@/app/operations/sale-payment-method-control";
import { getDayCloseData, type DayCloseData } from "@/lib/reports/day-close";
import { salePaymentMethodLabel, type SalePaymentMethodStatus } from "@/lib/operations/sale-payment-method";
import { COMPANY, vatFromGross } from "@/lib/company";
import { CrmHeader } from "../_components/section-header";
import { DayStrip } from "../_components/day-strip";
import { requireCrmSection } from "../_components/guard";
import { paymentTone } from "../_components/payment-parts";
import { BandFigure, BandStats, EmptyState, StatusBadge, TableCell, TableHead, WorkspaceSkeleton, partToneCls } from "../_components/ui";
import { countOf, formatChisinauDay, formatMoney, formatNumber } from "../_components/format";
import { SalesDayNav } from "../sales-day-nav";
import { DrawerCount } from "./drawer-count";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const dayLabelFormat = new Intl.DateTimeFormat("ro-MD", {
  timeZone: "Europe/Chisinau",
  weekday: "long",
  day: "numeric",
  month: "long",
});

export default async function DayClosePage({
  searchParams,
}: {
  searchParams: Promise<{ day?: string }>;
}) {
  const appUser = await requireCrmSection("inchidere-zi");
  const { day } = await searchParams;
  const dataPromise = getDayCloseData(day);

  return (
    <>
      <CrmHeader
        section="inchidere-zi"
        role={appUser.role}
        hero={
          <Suspense
            key={day ?? "azi"}
            fallback={<div aria-hidden="true" className="skeleton-pulse mt-4 h-40 rounded-[0.375rem] bg-(--c-surface)" />}
          >
            <DayCloseBand dataPromise={dataPromise} />
          </Suspense>
        }
      >
        <Suspense fallback={null}>
          <DayCloseActions dataPromise={dataPromise} />
        </Suspense>
      </CrmHeader>
      <Suspense key={day ?? "azi"} fallback={<WorkspaceSkeleton rows={6} />}>
        <DayCloseWork dataPromise={dataPromise} />
      </Suspense>
    </>
  );
}

async function DayCloseActions({ dataPromise }: { dataPromise: Promise<DayCloseData> }) {
  const { dayKey } = await dataPromise;
  return (
    <>
      <SalesDayNav dayKey={dayKey} basePath="/crm/inchidere-zi" />
      {[
        { format: "pdf", label: "PDF", icon: FileText },
        { format: "xlsx", label: "Excel", icon: Download },
      ].map(({ format, label, icon: Icon }) => (
        <a
          key={format}
          href={`/api/export/sales-register?from=${dayKey}&to=${dayKey}&format=${format}`}
          target="_blank"
          rel="noreferrer"
          title={`Registrul zilei, ${label}`}
          className="button-secondary inline-flex h-9 items-center gap-1.5 border border-(--c-line) bg-(--c-surface) px-3 text-sm font-medium text-(--c-ink) hover:bg-(--c-hover)"
        >
          <Icon className="size-4 text-(--c-muted)" aria-hidden="true" /> {label}
        </a>
      ))}
    </>
  );
}

/** Suma mare e cea cu care compari sertarul; restul zilei stă lângă ea. */
async function DayCloseBand({ dataPromise }: { dataPromise: Promise<DayCloseData> }) {
  const data = await dataPromise;
  const date = dayLabelFormat.format(new Date(`${data.dayKey}T12:00:00`));

  return (
    <div className="mt-4 grid items-end gap-x-12 gap-y-5 lg:grid-cols-[auto_minmax(0,1fr)]">
      <div className="grid gap-4">
        <BandFigure
          label={`Numerar în casă, ${data.dayKey === formatChisinauDay() ? "azi, " : ""}${date}`}
          value={`${formatMoney(data.cashInHand)} lei`}
        />
        <BandStats
          stats={[
            {
              label: "Vândut",
              value: `${formatMoney(data.salesTotal)} lei`,
              hint: countOf(data.salesCount, "o vânzare", "vânzări"),
            },
            {
              label: "După retururi",
              value: `${formatMoney(data.netLei)} lei`,
              hint: data.vat ? `din care TVA ${formatMoney(data.vat.tva)} lei` : undefined,
            },
            ...(data.collectedByBank > 0
              ? [
                  {
                    label: "Venit prin bancă",
                    value: `${formatMoney(data.collectedByBank)} lei`,
                    hint: data.bankPayments.length === 1 ? "o proformă" : `${formatNumber(data.bankPayments.length)} proforme`,
                  },
                ]
              : []),
          ]}
        />
      </div>
      <DayStrip dayKey={data.dayKey} basePath="/crm/inchidere-zi" />
    </div>
  );
}

async function DayCloseWork({ dataPromise }: { dataPromise: Promise<DayCloseData> }) {
  const data = await dataPromise;
  return (
    <div className="motion-page grid items-start gap-4 p-4 lg:grid-cols-[23rem_minmax(0,1fr)] lg:px-6">
      <div className="grid gap-4">
        <CashSum data={data} />
        <PaidBy data={data} />
        <FiscalReceipts data={data} />
      </div>
      <div className="grid min-w-0 gap-4">
        <DaySales data={data} />
        <DayReturns data={data} />
        <Payments title="Datorii vechi, încasate în numerar" total={data.collectedFromPartners} payments={data.partnerPayments} />
        <Payments title="Proforme plătite prin bancă" total={data.collectedByBank} payments={data.bankPayments} />
      </div>
    </div>
  );
}

/** Un rând de socoteală: numele, un șir de puncte și suma, ca pe un bon. */
function SumLine({ label, note, lei, sign = "", strong = false, warn = false }: { label: ReactNode; note?: string; lei: number; sign?: string; strong?: boolean; warn?: boolean }) {
  return (
    <div className={strong ? "text-base font-semibold" : ""}>
      <dt className="flex items-baseline gap-2">
        <span className={warn ? "text-(--c-red)" : ""}>{label}</span>
        <span className="min-w-4 flex-1 border-b border-dotted border-(--c-line-strong)" aria-hidden="true" />
      </dt>
      <dd className="whitespace-nowrap text-right font-semibold tabular-nums">
        {sign}
        {formatMoney(lei)} lei
      </dd>
      {note ? <dd className="col-span-2 -mt-0.5 pl-4 text-xs font-normal text-(--c-muted)">{note}</dd> : null}
    </div>
  );
}

const sumListCls = "grid gap-2 text-sm [&>div]:grid [&>div]:grid-cols-[minmax(0,1fr)_auto] [&>div]:items-baseline [&>div]:gap-x-2";

function CashSum({ data }: { data: DayCloseData }) {
  return (
    <section className="crm-card p-4">
      <h2 className="mb-3 font-semibold">Socoteala casei</h2>
      <dl className={sumListCls}>
        <SumLine label="Vânzări în numerar" lei={data.methods.cash.lei} />
        <SumLine label="Datorii încasate" lei={data.collectedFromPartners} sign="+ " />
        <SumLine label="Retururi plătite din casă" lei={data.cashReturnsLei} sign="− " />
        <div className="border-t border-(--c-line-strong) pt-2 text-base font-semibold">
          <dt>Trebuie să fie în casă</dt>
          <dd className="whitespace-nowrap text-right tabular-nums">{formatMoney(data.cashInHand)} lei</dd>
        </div>
      </dl>
      <DrawerCount expected={data.cashInHand} />
    </section>
  );
}

/** Ce s-a vândut fără să ajungă în sertar: aici se vede de ce vânzările nu sunt egale cu numerarul. */
function PaidBy({ data }: { data: DayCloseData }) {
  const rows: { method: SalePaymentMethodStatus; count: number; lei: number; note?: string }[] = [
    { method: "CASH", count: data.methods.cash.count, lei: data.methods.cash.lei },
    { method: "CARD", count: data.methods.card.count, lei: data.methods.card.lei },
    { method: "TRANSFER", count: data.methods.transfer.count, lei: data.methods.transfer.lei, note: "Banii vin când plătește proforma." },
    { method: "CREDIT", count: data.methods.credit.count, lei: data.methods.credit.lei, note: "Marfa a plecat, banii încă nu." },
    { method: null, count: data.methods.unspecified.count, lei: data.methods.unspecified.lei, note: "Alege metoda de plată la Vânzări." },
  ];
  return (
    <section className="crm-card p-4">
      <h2 className="mb-3 font-semibold">Cum s-a plătit</h2>
      <dl className={sumListCls}>
        {rows
          .filter((row) => row.count > 0)
          .map(({ method, count, lei, note }) => (
            <SumLine
              key={method ?? "none"}
              warn={method === null}
              label={
                <span className="inline-flex items-center gap-2">
                  <span className={`size-2 rounded-[2px] ${partToneCls[paymentTone(method)]}`} aria-hidden="true" />
                  {salePaymentMethodLabel(method)}
                  <span className="text-(--c-muted)">× {formatNumber(count)}</span>
                </span>
              }
              note={note}
              lei={lei}
            />
          ))}
        <div className="border-t border-(--c-line-strong) pt-2 font-semibold">
          <dt>Total vânzări</dt>
          <dd className="whitespace-nowrap text-right tabular-nums">{formatMoney(data.salesTotal)} lei</dd>
        </div>
      </dl>
    </section>
  );
}

function FiscalReceipts({ data }: { data: DayCloseData }) {
  const { registered, notRegistered, undeclared } = data.cashRegister;
  return (
    <section className="crm-card p-4">
      <h2 className="mb-3 font-semibold">Casa de marcat</h2>
      <dl className={sumListCls}>
        <SumLine label={<>Cu bon fiscal <span className="text-(--c-muted)">× {formatNumber(registered.count)}</span></>} lei={registered.lei} />
        <SumLine label={<>Fără bon <span className="text-(--c-muted)">× {formatNumber(notRegistered.count)}</span></>} lei={notRegistered.lei} />
        {undeclared.count > 0 ? (
          <SumLine warn label={<>Nespecificat <span className="text-(--c-muted)">× {formatNumber(undeclared.count)}</span></>} lei={undeclared.lei} />
        ) : null}
      </dl>
    </section>
  );
}

function TableCard({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <section className="overflow-hidden crm-card">
      <h2 className="flex flex-wrap items-baseline justify-between gap-x-4 px-4 py-2.5 font-semibold">
        {title}
        {note ? <span className="text-sm tabular-nums">{note}</span> : null}
      </h2>
      {children}
    </section>
  );
}

/** Ora documentului; cel trecut în sistem în altă zi nu are una. */
function TimeCell({ time }: { time: string }) {
  return (
    <TableCell className="whitespace-nowrap tabular-nums text-(--c-muted)">
      {time || <span title="Trecut în sistem în altă zi">mai târziu</span>}
    </TableCell>
  );
}

function DaySales({ data }: { data: DayCloseData }) {
  if (data.sales.length === 0) {
    return (
      <div className="crm-card">
        <EmptyState title="Nicio vânzare în ziua asta" part="p41702-1">
          Apasă o bară de sus ca să treci la altă zi.
        </EmptyState>
      </div>
    );
  }
  return (
    <TableCard title="Vânzările zilei">
      <table className="crm-table w-full border-collapse text-left text-sm">
        <thead className="border-y border-(--c-line-2) bg-(--c-surface-2)">
          <tr>
            <TableHead>Ora</TableHead>
            <TableHead>Document</TableHead>
            <TableHead>Plată</TableHead>
            <TableHead secondary>Casa de marcat</TableHead>
            {COMPANY.vatPayer ? <TableHead align="right" secondary>TVA</TableHead> : null}
            <TableHead align="right">Total</TableHead>
          </tr>
        </thead>
        <tbody>
          {data.sales.map((sale) => (
            <tr key={sale.id} className="motion-table-row border-t border-(--c-line-2) first:border-t-0 hover:bg-(--c-surface-2)">
              <TimeCell time={sale.time} />
              <TableCell>
                <span className="font-semibold">#{sale.number}</span>
                {sale.partnerName ? <span className="ml-2 max-sm:ml-0 max-sm:block">{sale.partnerName}</span> : null}
              </TableCell>
              <TableCell><SalePaymentMethodBadge value={sale.paymentMethod} /></TableCell>
              <TableCell secondary>
                {sale.cashRegistered === true ? (
                  <StatusBadge tone="green">Cu bon</StatusBadge>
                ) : sale.cashRegistered === false ? (
                  <StatusBadge tone="gray">Fără bon</StatusBadge>
                ) : null}
              </TableCell>
              {COMPANY.vatPayer ? (
                <TableCell align="right" secondary className="whitespace-nowrap tabular-nums text-(--c-muted)">
                  {formatMoney(vatFromGross(sale.totalLei, COMPANY.vatRate).tva)}
                </TableCell>
              ) : null}
              <TableCell align="right" className="whitespace-nowrap font-semibold tabular-nums">{formatMoney(sale.totalLei)} lei</TableCell>
            </tr>
          ))}
        </tbody>
      </table>
    </TableCard>
  );
}

function DayReturns({ data }: { data: DayCloseData }) {
  if (data.returnDocs.length === 0) return null;
  return (
    <TableCard title="Retururile zilei" note={<span className="text-(--c-red)">− {formatMoney(data.returnsLei)} lei</span>}>
      <table className="crm-table w-full border-collapse text-left text-sm">
        <thead className="sr-only">
          <tr>
            <TableHead>Ora</TableHead>
            <TableHead>Document</TableHead>
            <TableHead>Restituire</TableHead>
            <TableHead align="right">Total</TableHead>
          </tr>
        </thead>
        <tbody>
          {data.returnDocs.map((ret) => (
            <tr key={ret.id} className="motion-table-row border-t border-(--c-line-2) hover:bg-(--c-surface-2)">
              <TimeCell time={ret.time} />
              <TableCell>
                <span className="font-semibold">Retur #{ret.number}</span>
                {ret.sourceSaleNumber ? <span className="text-(--c-muted)"> din vânzarea #{ret.sourceSaleNumber}</span> : null}
                {ret.partnerName ? <span className="block text-xs text-(--c-muted)">{ret.partnerName}</span> : null}
              </TableCell>
              <TableCell><SalePaymentMethodBadge value={ret.paymentMethod} /></TableCell>
              <TableCell align="right" className="whitespace-nowrap font-semibold tabular-nums text-(--c-red)">− {formatMoney(ret.totalLei)} lei</TableCell>
            </tr>
          ))}
        </tbody>
      </table>
    </TableCard>
  );
}

function Payments({ title, total, payments }: { title: string; total: number; payments: DayCloseData["partnerPayments"] }) {
  if (payments.length === 0) return null;
  return (
    <TableCard title={title} note={`${formatMoney(total)} lei`}>
      <ul className="text-sm">
        {payments.map((payment) => (
          <li key={payment.id} className="flex items-baseline justify-between gap-4 border-t border-(--c-line-2) px-4 py-2">
            <span>
              <span className="font-medium">{payment.partnerName}</span>
              {payment.notes ? <span className="block text-xs text-(--c-muted)">{payment.notes}</span> : null}
            </span>
            <span className="whitespace-nowrap font-semibold tabular-nums">{formatMoney(payment.amountLei)} lei</span>
          </li>
        ))}
      </ul>
    </TableCard>
  );
}
