"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, CalendarClock, CheckCircle2, Clock, PackageCheck, Phone, Search, Truck } from "lucide-react";
import {
  FilterField,
  HeroPanel,
  SegmentCount,
  StatusBadge,
  filterControlCls,
  segmentCls,
  segmentedCls,
} from "@/app/crm/_components/ui";
import { PaymentAccountRowActions } from "@/app/payment-accounts/payment-account-row-actions";
import { CopyMessage } from "@/app/crm/_components/copy-message";
import { telHref } from "@/lib/phone";
import type { PaymentAccountsData } from "@/lib/payment-accounts/queries";
import { vehicleLabel } from "@/lib/catalog/vehicle-label";
import { formatDateInputValue } from "@/lib/operations/date-input";

const money = new Intl.NumberFormat("ro-MD", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat("ro-MD", {
  timeZone: "Europe/Chisinau",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

type ProformaFilter = "toate" | "neachitate" | "restante" | "de-predat" | "finalizate" | "anulate";

function dayDiffFromToday(target: Date, todayKey: string) {
  const targetKey = formatDateInputValue(new Date(target));
  const targetUtc = new Date(`${targetKey}T12:00:00Z`).getTime();
  const todayUtc = new Date(`${todayKey}T12:00:00Z`).getTime();
  return Math.round((targetUtc - todayUtc) / DAY);
}

export function PaymentAccountsWorkspace({
  data,
  canSubmitEFactura,
}: {
  data: PaymentAccountsData;
  canSubmitEFactura: boolean;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ProformaFilter>("toate");
  const todayKey = useMemo(() => formatDateInputValue(new Date()), []);
  const monthPrefix = todayKey.slice(0, 7);

  const live = data.accounts.filter((account) => !account.cancelledAt);
  const unpaid = live.filter((account) => !account.paidAt);
  const sum = (rows: typeof live) => rows.reduce((total, account) => total + Number(account.totalGross), 0);
  const overdue = unpaid.filter(
    (account) => account.dueDate && dayDiffFromToday(account.dueDate, todayKey) < 0,
  );
  const dueSoon = unpaid.filter((account) => {
    if (!account.dueDate) return false;
    const diff = dayDiffFromToday(account.dueDate, todayKey);
    return diff >= 0 && diff <= 7;
  });
  const later = unpaid.filter((account) => !overdue.includes(account) && !dueSoon.includes(account));
  const paidThisMonth = live.filter(
    (account) => account.paidAt && formatDateInputValue(new Date(account.paidAt)).startsWith(monthPrefix),
  );
  const toDeliver = live.filter((account) => account.paidAt && !account.fulfilledAt);

  const qLower = query.trim().toLowerCase();
  const searched = qLower
    ? data.accounts.filter((acc) =>
        [
          `#${acc.number}`,
          String(acc.number),
          acc.customerName,
          acc.customerIdno,
          acc.customerPhone,
          acc.notes,
          ...acc.lines.map((l) => `${l.productCode ?? ""} ${l.description}`),
        ]
          .filter(Boolean)
          .some((field) => field!.toLowerCase().includes(qLower)),
      )
    : data.accounts;

  const matchesFilter = (acc: PaymentAccountsData["accounts"][number], f: ProformaFilter) => {
    if (f === "anulate") return Boolean(acc.cancelledAt);
    if (f === "neachitate") return !acc.cancelledAt && !acc.paidAt;
    if (f === "restante") {
      return !acc.cancelledAt && !acc.paidAt && Boolean(acc.dueDate && dayDiffFromToday(acc.dueDate, todayKey) < 0);
    }
    if (f === "de-predat") return !acc.cancelledAt && Boolean(acc.paidAt) && !acc.fulfilledAt;
    if (f === "finalizate") return !acc.cancelledAt && Boolean(acc.paidAt) && Boolean(acc.fulfilledAt);
    return true;
  };

  const filtered = searched.filter((acc) => matchesFilter(acc, filter));

  const filterTabs: { id: ProformaFilter; label: string }[] = [
    { id: "toate", label: "Toate" },
    { id: "neachitate", label: "Neachitate" },
    { id: "restante", label: "Restante" },
    { id: "de-predat", label: "De predat" },
    { id: "finalizate", label: "Finalizate" },
    { id: "anulate", label: "Anulate" },
  ];

  return (
    <section className="motion-page grid grid-cols-1 gap-4 p-4 lg:px-6 lg:py-3">
      {live.length > 0 ? (
        <HeroPanel
          label="Neachitate"
          value={`${money.format(sum(unpaid))} lei`}
          note={`în ${unpaid.length} ${unpaid.length === 1 ? "proformă" : "proforme"}`}
          segments={[
            { label: "Restante", value: `${money.format(sum(overdue))} lei`, amount: sum(overdue), tone: "red" as const, note: `${overdue.length} proforme` },
            { label: "Scadente în 7 zile", value: `${money.format(sum(dueSoon))} lei`, amount: sum(dueSoon), tone: "yellow" as const, note: `${dueSoon.length} proforme` },
            { label: "Mai târziu", value: `${money.format(sum(later))} lei`, amount: sum(later), tone: "blue" as const, note: `${later.length} proforme` },
          ].filter((segment) => segment.amount > 0)}
          stats={[
            { label: "Achitate luna aceasta", value: `${money.format(sum(paidThisMonth))} lei`, hint: `${paidThisMonth.length} proforme`, icon: CheckCircle2, tone: "green" },
            { label: "Achitate, de predat", value: String(toDeliver.length), hint: toDeliver.length > 0 ? `${money.format(sum(toDeliver))} lei` : "nimic de predat", icon: Truck, tone: "yellow" },
            { label: "Emise în total", value: String(live.length), icon: PackageCheck, tone: "lilac" },
          ]}
        />
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <FilterField icon={<Search />} label="Caută proformă" active={Boolean(qLower)}>
          <input
            className={`${filterControlCls} w-48 sm:w-64 cursor-text`}
            value={query}
            onChange={(event) => setQuery(event.currentTarget.value)}
            placeholder="#nr, client, IDNO, piesă…"
          />
        </FilterField>

        <div className={segmentedCls}>
          {filterTabs.map((tab) => {
            const count = searched.filter((acc) => matchesFilter(acc, tab.id)).length;
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={segmentCls(active)}
              >
                {tab.label} <SegmentCount active={active} value={count} />
              </button>
            );
          })}
        </div>
      </div>

      <div className="overflow-hidden crm-card">
        <div className="overflow-x-auto">
          <table className="crm-table w-full min-w-[960px] border-collapse text-left text-sm">
            <thead className="border-b border-(--c-line) bg-(--c-surface-2) text-xs text-(--c-muted)">
              <tr>
                <Head>Cont</Head>
                <Head>Client</Head>
                <Head>Marfă</Head>
                <Head>Status</Head>
                <Head right>Total</Head>
                <Head right>Acțiuni</Head>
              </tr>
            </thead>
            <tbody>
              {filtered.map((account) => {
                const phoneLink = telHref(account.customerPhone);
                const daysUntilDue = account.dueDate
                  ? dayDiffFromToday(account.dueDate, todayKey)
                  : null;
                return (
                  <tr key={account.id} className="border-t border-(--c-line-2) align-top hover:bg-(--c-surface-2)">
                    <Cell>
                      <span className="font-semibold">#{account.number}</span>
                      <span className="mt-1 block text-xs text-(--c-muted)">{date.format(new Date(account.issueDate))}</span>
                      {account.dueDate ? (
                        <span className="block text-xs text-(--c-muted-2)">
                          scadent {date.format(new Date(account.dueDate))}
                        </span>
                      ) : null}
                      {account.saleDocument ? (
                        <span className="mt-0.5 block text-xs font-medium text-(--c-accent-strong)">
                          Vânzare #{account.saleDocument.number}
                        </span>
                      ) : null}
                    </Cell>
                    <Cell>
                      <div className="flex items-center gap-3">
                        <Initials name={account.customerName} />
                        <div className="min-w-0">
                          <span className="block font-semibold">{account.customerName}</span>
                          <span className="block text-xs tabular-nums text-(--c-muted-2)">
                            IDNO {account.customerIdno}
                          </span>
                          {account.customerPhone ? (
                            phoneLink ? (
                              <a
                                href={phoneLink}
                                className="mt-0.5 inline-flex items-center gap-1 text-xs text-(--c-muted) hover:text-(--c-ink) hover:underline"
                              >
                                <Phone className="size-3" aria-hidden="true" />
                                {account.customerPhone}
                              </a>
                            ) : (
                              <span className="mt-0.5 block text-xs text-(--c-muted)">
                                {account.customerPhone}
                              </span>
                            )
                          ) : null}
                        </div>
                      </div>
                    </Cell>
                    <Cell>
                      <div className="grid gap-1">
                        {account.lines.map((line) => {
                          const vehicle = vehicleLabel(line.product?.fitment);
                          return (
                            <span key={line.id}>
                              {line.productCode ? `${line.productCode} ` : ""}
                              {line.description}{" "}
                              <span className="tabular-nums text-(--c-muted)">×{line.quantity}</span>
                              {vehicle ? <span className="block text-xs text-(--c-muted)">{vehicle}</span> : null}
                            </span>
                          );
                        })}
                      </div>
                      <span className="mt-1.5 block text-xs text-(--c-muted-2)">
                        Din {account.warehouse.name}
                      </span>
                      {account.notes ? (
                        <span className="mt-0.5 block max-w-xs text-xs text-(--c-muted)">
                          Notă: {account.notes}
                        </span>
                      ) : null}
                    </Cell>
                    <Cell>
                      <Flow account={account} daysUntilDue={daysUntilDue} />
                      {!account.cancelledAt && !account.paidAt && daysUntilDue !== null && daysUntilDue <= 7 ? (
                        <CopyMessage
                          className="mt-2"
                          label="Amintește clientului"
                          text={reminderText(account, daysUntilDue)}
                          phone={account.customerPhone}
                        />
                      ) : null}
                    </Cell>
                    <Cell right>
                      <span className="tabular-nums font-semibold">
                        {money.format(Number(account.totalGross))} lei
                      </span>
                    </Cell>
                    <Cell right>
                      <PaymentAccountRowActions
                        cancelled={Boolean(account.cancelledAt)}
                        canSubmitEFactura={canSubmitEFactura}
                        dueDate={account.dueDate ? formatDateInputValue(new Date(account.dueDate)) : ""}
                        notes={account.notes ?? ""}
                        eFacturaMessage={account.eFacturaMessage}
                        eFacturaResponseCode={account.eFacturaResponseCode}
                        eFacturaStatus={account.eFacturaStatus}
                        fulfilled={Boolean(account.fulfilledAt)}
                        id={account.id}
                        number={account.number}
                        paid={Boolean(account.paidAt)}
                      />
                    </Cell>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 ? (
          <p className="px-4 py-12 text-center text-sm text-(--c-muted)">
            {data.accounts.length === 0
              ? "Nu există conturi de plată."
              : "Niciun cont de plată nu corespunde căutării sau filtrului."}
          </p>
        ) : null}
      </div>
    </section>
  );
}

const DAY = 24 * 60 * 60 * 1000;

function reminderText(account: PaymentAccountsData["accounts"][number], daysUntilDue: number) {
  const due = new Date(account.dueDate!);
  const late = -daysUntilDue;
  const term =
    late > 0
      ? `Termenul de plată (${date.format(due)}) a fost depășit cu ${late} ${late === 1 ? "zi" : "zile"}.`
      : `Termenul de plată este ${date.format(due)}.`;
  return [
    "Bună ziua!",
    `Vă reamintim de contul de plată nr. ${account.number} din ${date.format(new Date(account.issueDate))}, în sumă de ${money.format(Number(account.totalGross))} lei. ${term}`,
    "Dacă ați achitat deja, vă rugăm să ignorați acest mesaj. Mulțumim!",
    "Autometal",
  ].join("\n");
}

function Flow({
  account,
  daysUntilDue,
}: {
  account: PaymentAccountsData["accounts"][number];
  daysUntilDue: number | null;
}) {
  if (account.cancelledAt) return <StatusBadge tone="gray">Anulat</StatusBadge>;
  if (account.fulfilledAt && account.paidAt) {
    return (
      <StatusBadge tone="green">
        <CheckCircle2 aria-hidden="true" />
        Achitat și predat
      </StatusBadge>
    );
  }
  if (account.fulfilledAt && !account.paidAt) {
    return (
      <StatusBadge tone="amber">
        <Clock aria-hidden="true" />
        Predat, neachitat
      </StatusBadge>
    );
  }
  if (account.paidAt) {
    return (
      <StatusBadge tone="blue">
        <Truck aria-hidden="true" />
        Achitat, de predat
      </StatusBadge>
    );
  }
  if (daysUntilDue === null) return <StatusBadge tone="gray">Emis</StatusBadge>;
  if (daysUntilDue < 0) {
    const late = -daysUntilDue;
    return (
      <StatusBadge tone="red">
        <AlertTriangle aria-hidden="true" />
        Restant de {late} {late === 1 ? "zi" : "zile"}
      </StatusBadge>
    );
  }
  return (
    <StatusBadge tone={daysUntilDue <= 7 ? "amber" : "gray"}>
      <CalendarClock aria-hidden="true" />
      {daysUntilDue === 0
        ? "Scadent azi"
        : `Scadent în ${daysUntilDue} ${daysUntilDue === 1 ? "zi" : "zile"}`}
    </StatusBadge>
  );
}

function Initials({ name }: { name: string }) {
  const letters = name
    .replace(/["„”«»]/g, "")
    .split(/\s+/)
    .filter((part) => part.length > 1)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <span
      aria-hidden="true"
      className="grid size-9 shrink-0 place-items-center rounded-full bg-(--c-line-2) text-xs font-semibold text-(--c-ink-2)"
    >
      {letters || "?"}
    </span>
  );
}

function Head({ children, right = false }: { children: React.ReactNode; right?: boolean }) {
  return <th className={`px-3 py-2.5 font-semibold ${right ? "text-right" : ""}`}>{children}</th>;
}
function Cell({ children, right = false }: { children: React.ReactNode; right?: boolean }) {
  return <td className={`px-3 py-3 ${right ? "text-right" : ""}`}>{children}</td>;
}
