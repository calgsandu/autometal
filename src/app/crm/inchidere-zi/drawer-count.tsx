"use client";

import { useState } from "react";
import { formatMoney } from "../_components/format";

/** Numeri sertarul, scrii suma și vezi pe loc dacă se potrivește. Nu se salvează nicăieri. */
export function DrawerCount({ expected }: { expected: number }) {
  const [text, setText] = useState("");
  const counted = Number(text.replace(/[\s.]/g, "").replace(",", "."));
  const known = text.trim() !== "" && Number.isFinite(counted);
  const diff = Math.round((counted - expected) * 100) / 100;

  return (
    <div className="mt-3 border-t border-(--c-line-2) pt-3">
      <label className="flex items-center justify-between gap-3 text-sm">
        <span>
          Cât ai numărat?
          <span className="block text-xs text-(--c-muted)">Doar pentru verificare, nu se salvează.</span>
        </span>
        <span className="flex items-center gap-1.5">
          <input
            value={text}
            onChange={(event) => setText(event.target.value)}
            inputMode="decimal"
            autoComplete="off"
            placeholder={formatMoney(expected)}
            className="field-control h-9 w-28 rounded-[0.375rem] border border-(--c-line-strong) bg-(--c-surface) px-2.5 text-right font-semibold tabular-nums"
          />
          lei
        </span>
      </label>
      <p aria-live="polite" className="mt-2 min-h-5 text-right text-sm font-semibold">
        {!known ? null : diff === 0 ? (
          <span className="text-(--c-green)">Se potrivește la leu.</span>
        ) : diff > 0 ? (
          <span className="text-(--c-amber)">{formatMoney(diff)} lei în plus</span>
        ) : (
          <span className="text-(--c-red)">Lipsesc {formatMoney(-diff)} lei</span>
        )}
      </p>
    </div>
  );
}
