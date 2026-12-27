"use client";

import { useState } from "react";
import { TabRow } from "@/app/crm/_components/tab-row";
import { convertFromLei, type ExchangeRates } from "@/lib/currency/rates";

const currencies = [
  { id: "MDL", label: "Lei", unit: "lei" },
  { id: "EUR", label: "Euro", unit: "€" },
  { id: "USD", label: "Dolari", unit: "$" },
] as const;

const numberFormat = new Intl.NumberFormat("ro-MD", { maximumFractionDigits: 0 });

/** Cât face marfa din depozite la prețul de raft, în lei, euro sau dolari. */
export function CurrencyWidget({ valueLei, rates }: { valueLei: number; rates: ExchangeRates }) {
  const [currency, setCurrency] = useState<(typeof currencies)[number]>(currencies[0]);

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-x-4">
        <p className="text-sm text-(--c-muted)">Marfa din depozite, la preț de raft</p>
        <TabRow>
          {currencies.map((item) => (
            <button
              key={item.id}
              type="button"
              className="crm-tab"
              aria-current={item.id === currency.id ? "true" : undefined}
              onClick={() => setCurrency(item)}
            >
              {item.label}
            </button>
          ))}
        </TabRow>
      </div>
      <p className="v-display mt-1 text-[2.5rem] leading-none lg:text-[3.25rem]" aria-live="polite">
        {numberFormat.format(convertFromLei(valueLei, currency.id, rates))} {currency.unit}
      </p>
      <p className="mt-2 text-xs text-(--c-muted)" title={rates.reason}>
        1 € = {rates.EUR.toFixed(2)} lei, 1 $ = {rates.USD.toFixed(2)} lei
        {rates.source === "live" ? ", cursul de azi" : ", curs aproximativ"}
      </p>
    </div>
  );
}
