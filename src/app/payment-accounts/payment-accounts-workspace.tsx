"use client";

import { useState, ViewTransition } from "react";
import { Phone, Search } from "lucide-react";
import { CopyMessage } from "@/app/crm/_components/copy-message";
import { countOf, formatDate, formatMoney } from "@/app/crm/_components/format";
import {
  EmptyState,
  FilterField,
  FilterTabs,
  PartThumb,
  filterControlCls,
} from "@/app/crm/_components/ui";
import { PaymentAccountRowActions } from "@/app/payment-accounts/payment-account-row-actions";
import { vehicleName } from "@/lib/catalog/vehicle-label";
import { daysUntil, formatDateInputValue } from "@/lib/operations/date-input";
import type { PaymentAccountsData } from "@/lib/payment-accounts/queries";
import { paymentAccountStage, type PaymentAccountStage } from "@/lib/payment-accounts/status";
import { telHref } from "@/lib/phone";

type Account = PaymentAccountsData["accounts"][number];

/** Grupele listei, în ordinea grabei: întâi ce e restant, la sfârșit ce s-a terminat. */
const GROUPS: { stage: PaymentAccountStage; title: string; hint: string }[] = [
  { stage: "restante", title: "Restante", hint: "termenul de plată a trecut" },
  { stage: "neachitate", title: "De achitat", hint: "în termen" },
  { stage: "de-predat", title: "Achitate, de predat", hint: "banii au venit, marfa încă nu a plecat" },
  { stage: "finalizate", title: "Încheiate", hint: "achitate și predate" },
  { stage: "anulate", title: "Anulate", hint: "" },
];

const FILTERS: { id: string; label: string; stages: PaymentAccountStage[] }[] = [
  { id: "toate", label: "Toate", stages: GROUPS.map((group) => group.stage) },
  { id: "neachitate", label: "Neachitate", stages: ["restante", "neachitate"] },
  { id: "restante", label: "Restante", stages: ["restante"] },
  { id: "de-predat", label: "De predat", stages: ["de-predat"] },
  { id: "finalizate", label: "Încheiate", stages: ["finalizate"] },
  { id: "anulate", label: "Anulate", stages: ["anulate"] },
];

export function PaymentAccountsWorkspace({
  data,
  photos,
  canSubmitEFactura,
}: {
  data: PaymentAccountsData;
  /** Poza fiecărei linii, după id-ul ei. */
  photos: Record<string, string | null>;
  canSubmitEFactura: boolean;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState(FILTERS[0]);

  const needle = query.trim().toLowerCase();
  const found = data.accounts
    .filter(
      (account) =>
        !needle ||
        [
          `#${account.number}`,
          account.customerName,
          account.customerIdno,
          account.customerPhone,
          account.notes,
          ...account.lines.map((line) => `${line.productCode ?? ""} ${line.description}`),
        ].some((field) => field?.toLowerCase().includes(needle)),
    )
    .map((account) => ({ account, stage: paymentAccountStage(account) }));
  const groups = GROUPS.filter((group) => filter.stages.includes(group.stage))
    .map((group) => ({ ...group, accounts: found.filter((one) => one.stage === group.stage).map((one) => one.account) }))
    .filter((group) => group.accounts.length > 0);

  if (data.accounts.length === 0) {
    return (
      <section className="p-4 lg:px-6">
        <div className="crm-card">
          <EmptyState title="Nicio proformă încă" part="p14903-1">
            Când o firmă plătește prin bancă, îi emiți de sus un cont de plată. Aici vezi apoi dacă a achitat și dacă i-ai predat marfa.
          </EmptyState>
        </div>
      </section>
    );
  }

  return (
    <section className="motion-page grid grid-cols-1 gap-4 p-4 pt-3 lg:px-6">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <FilterTabs
          label="Proforme"
          tabs={FILTERS.map((one) => ({
            key: one.id,
            label: one.label,
            count: found.filter(({ stage }) => one.stages.includes(stage)).length,
            active: one.id === filter.id,
            onSelect: () => setFilter(one),
          }))}
        />
        <div className="grid max-sm:w-full">
          <FilterField icon={<Search />} label="Caută proformă" active={Boolean(needle)}>
            <input
              className={`${filterControlCls} w-full cursor-text sm:w-64`}
              value={query}
              onChange={(event) => setQuery(event.currentTarget.value)}
              placeholder="#nr, client, IDNO, piesă…"
            />
          </FilterField>
        </div>
      </div>

      {groups.map((group) => (
        <section key={group.stage} aria-label={group.title}>
          <h2 className="flex flex-wrap items-baseline gap-x-2 px-1 pb-1.5 font-semibold">
            <span className={group.stage === "restante" ? "text-(--c-red)" : ""}>
              {group.title} <span className="tabular-nums">{group.accounts.length}</span>
            </span>
            <span className="text-sm font-normal text-(--c-muted)">{group.hint}</span>
            <span className="ml-auto text-sm tabular-nums">
              {formatMoney(group.accounts.reduce((sum, account) => sum + Number(account.totalGross), 0))} lei
            </span>
          </h2>
          <ul className="overflow-hidden crm-card">
            {group.accounts.map((account) => (
              // Achitată sau predată, proforma alunecă în grupa ei nouă.
              <ViewTransition key={account.id} name={`proforma-${account.id}`} share="muta" default="none">
                <li className="border-t border-(--c-line-2) first:border-t-0">
                  <AccountRow account={account} photos={photos} canSubmitEFactura={canSubmitEFactura} />
                </li>
              </ViewTransition>
            ))}
          </ul>
        </section>
      ))}
      {groups.length === 0 ? <p className="px-1 py-6 text-sm text-(--c-muted)">Nicio proformă aici. Schimbă filtrul sau căutarea.</p> : null}
    </section>
  );
}

function AccountRow({
  account,
  photos,
  canSubmitEFactura,
}: {
  account: Account;
  photos: Record<string, string | null>;
  canSubmitEFactura: boolean;
}) {
  const phone = telHref(account.customerPhone);
  const left = account.dueDate ? daysUntil(new Date(account.dueDate)) : null;

  return (
    <article className="grid gap-x-6 gap-y-3 p-3 text-sm sm:px-4 lg:grid-cols-[minmax(0,13rem)_minmax(0,1fr)_minmax(0,20rem)] xl:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_minmax(0,19rem)_19rem]">
      <div className="min-w-0">
        <h3 className="flex items-baseline justify-between gap-3 text-[0.9375rem] font-semibold">
          <span className="min-w-0 text-pretty">{account.customerName}</span>
          <span className="whitespace-nowrap tabular-nums xl:hidden">{formatMoney(account.totalGross)} lei</span>
        </h3>
        <p className="text-xs text-(--c-muted)">
          Proforma <span className="font-semibold text-(--c-ink)">#{account.number}</span>,{" "}
          <span className="whitespace-nowrap">IDNO {account.customerIdno}</span>
        </p>
        {account.customerPhone ? (
          phone ? (
            <a href={phone} className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium tabular-nums underline-offset-4 hover:underline">
              <Phone className="size-3 text-(--c-muted)" aria-hidden="true" />
              {account.customerPhone}
            </a>
          ) : (
            <span className="block text-xs text-(--c-muted)">{account.customerPhone}</span>
          )
        ) : null}
      </div>

      <div className="min-w-0">
        <ul className="grid gap-2">
          {account.lines.map((line) => {
            const car = vehicleName(line.product?.fitment);
            return (
              <li key={line.id} className="flex items-center gap-3 leading-snug">
                <PartThumb src={photos[line.id] ?? null} />
                <span className="min-w-0">
                  {line.productCode ? <span className="font-semibold">{line.productCode} </span> : null}
                  {line.description}
                  <span className="whitespace-nowrap font-semibold"> × {line.quantity}</span>
                  {car ? <span className="block text-xs text-(--c-muted)">{car}</span> : null}
                </span>
              </li>
            );
          })}
        </ul>
        {account.notes ? <p className="mt-1.5 text-pretty text-xs text-(--c-muted)">{account.notes}</p> : null}
      </div>

      <div>
        <Steps account={account} left={left} />
        {!account.cancelledAt && !account.paidAt && left !== null && left <= 7 ? (
          <CopyMessage
            className="mt-2.5"
            label="Amintește clientului"
            text={reminderText(account, left)}
            phone={account.customerPhone}
          />
        ) : null}
      </div>

      <div className="flex flex-col items-end gap-2 lg:col-span-3 xl:col-span-1">
        <span className="text-base font-semibold tabular-nums max-xl:hidden">{formatMoney(account.totalGross)} lei</span>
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
      </div>
    </article>
  );
}

/** Unde a ajuns proforma: emisă, achitată, predată, fiecare cu data ei. */
function Steps({ account, left }: { account: Account; left: number | null }) {
  const day = (value: Date) => formatDate(new Date(value));
  if (account.cancelledAt) {
    return (
      <p className="text-(--c-muted)">
        Emisă {day(account.issueDate)}, anulată {day(account.cancelledAt)}
      </p>
    );
  }
  const late = !account.paidAt && left !== null && left < 0;
  const steps: { state: "done" | "next" | "late" | "todo"; label: string; note: string }[] = [
    { state: "done", label: "Emisă", note: day(account.issueDate) },
    account.paidAt
      ? { state: "done", label: "Achitată", note: day(account.paidAt) }
      : {
          state: late ? "late" : "next",
          label: late ? "Neachitată" : "De achitat",
          note:
            left === null || !account.dueDate
              ? "fără termen"
              : late
                ? `restantă de ${countOf(-left, "o zi", "zile")}`
                : left === 0
                  ? "scade azi"
                  : left <= 7
                    ? `în ${countOf(left, "o zi", "zile")}`
                    : `până la ${day(account.dueDate)}`,
        },
    account.fulfilledAt
      ? { state: "done", label: "Predată", note: account.saleDocument ? `vânzarea #${account.saleDocument.number}` : day(account.fulfilledAt) }
      : { state: account.paidAt ? "next" : "todo", label: "De predat", note: `din ${account.warehouse.name}` },
  ];

  return (
    <ol className="crm-steps text-xs">
      {steps.map((step) => (
        <li key={step.label} data-state={step.state}>
          <span className={`block font-semibold ${step.state === "late" ? "text-(--c-red)" : step.state === "todo" ? "text-(--c-muted)" : ""}`}>
            {step.label}
          </span>
          <span className={step.state === "late" ? "text-(--c-red)" : "text-(--c-muted)"}>{step.note}</span>
        </li>
      ))}
    </ol>
  );
}

function reminderText(account: Account, left: number) {
  const due = formatDate(new Date(account.dueDate!));
  const term =
    left < 0
      ? `Termenul de plată (${due}) a fost depășit cu ${countOf(-left, "o zi", "zile")}.`
      : `Termenul de plată este ${due}.`;
  return [
    "Bună ziua!",
    `Vă reamintim de contul de plată nr. ${account.number} din ${formatDate(new Date(account.issueDate))}, în sumă de ${formatMoney(account.totalGross)} lei. ${term}`,
    "Dacă ați achitat deja, vă rugăm să ignorați acest mesaj. Mulțumim!",
    "Autometal",
  ].join("\n");
}
