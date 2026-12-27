"use client";

import { rowAction } from "@/app/components/action-toast";
import { useEffect, useState } from "react";
import { DeleteIconSubmit } from "@/app/components/delete-icon-submit";
import { OperationDrawer } from "@/app/components/operation-drawer";
import { formatDate, formatMoney } from "@/app/crm/_components/format";
import { BandStats, smallButtonCls } from "@/app/crm/_components/ui";
import { deletePartnerPaymentAction } from "@/app/partners/actions";
import type { PartnerLedgerEntry } from "@/lib/partners/debt";
import { withBalances } from "@/lib/partners/ledger";

type LedgerEntry = Omit<PartnerLedgerEntry, "date"> & { date: string };
type Ledger = { entries: LedgerEntry[]; complete: boolean };

/**
 * Fișa partenerului: din ce e făcut soldul.
 *
 * Coloana „Datorie" arăta o cifră fără nicio cale de a o urmări; aici sunt
 * mișcările care o compun, iar încasările tastate greșit se pot șterge.
 */
export function PartnerLedgerButton({
  partnerId,
  partnerName,
  balanceLei,
  compact = false,
}: {
  partnerId: string;
  partnerName: string;
  balanceLei: number;
  /** Pe rândurile de tabel: pe telefon rămâne doar iconița. */
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [ledger, setLedger] = useState<Ledger | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    fetch(`/api/partners/${partnerId}/ledger`)
      .then((response) => {
        if (!response.ok) throw new Error(String(response.status));
        return response.json() as Promise<Ledger>;
      })
      .then((data) => {
        if (alive) setLedger(data);
      })
      .catch(() => {
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [open, partnerId]);

  const entries = ledger?.entries ?? [];
  const parts = [
    { label: "A luat pe datorie", amount: sumOf(entries, "SALE") },
    { label: "A returnat", amount: -sumOf(entries, "RETURN") },
    { label: "A plătit", amount: -sumOf(entries, "PAYMENT") },
  ].filter(({ amount }) => amount > 0);

  return (
    <>
      <button
        className={`button-icon-book ${smallButtonCls} ${compact ? "max-sm:size-10! max-sm:justify-center max-sm:px-0!" : ""}`}
        title="Fișa partenerului"
        type="button"
        onClick={() => {
          // Starea se curăță aici, nu în efect: o redeschidere după o eroare de
          // rețea trebuie să pornească din nou de la „se încarcă".
          setLedger(null);
          setFailed(false);
          setOpen(true);
        }}
      >
        <span className={compact ? "max-sm:sr-only" : ""}>Fișă</span>
      </button>
      {open ? (
        <OperationDrawer
          title={partnerName}
          onClose={() => setOpen(false)}
          summary={
            <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3 pb-1">
              <div>
                <p className="v-display text-[2.25rem] leading-none sm:text-[2.75rem]">{formatMoney(Math.abs(balanceLei))} lei</p>
                <p className="mt-1 text-sm text-(--c-muted)">
                  {balanceLei > 0 ? "are de plătit" : balanceLei < 0 ? "a plătit în avans" : "nu are nimic de plătit"}
                </p>
              </div>
              {/* Din ce e făcut soldul. Pe o fișă tăiată la ultimele mișcări, sumele n-ar mai da soldul;
                  când clientul doar a luat, suma e chiar soldul de alături. */}
              {ledger?.complete && parts.length > 1 ? (
                <BandStats stats={parts.map(({ label, amount }) => ({ label, value: `${formatMoney(amount)} lei` }))} />
              ) : null}
            </div>
          }
        >
          <div className="grid gap-3 px-5 py-4">
            {failed ? (
              <p className="text-sm text-(--c-red)">Fișa nu s-a putut încărca. Închide-o și deschide-o din nou.</p>
            ) : ledger === null ? (
              <p className="text-sm text-(--c-muted)">Se încarcă...</p>
            ) : ledger.entries.length === 0 ? (
              <p className="text-sm text-(--c-muted)">
                Nicio mișcare: partenerul n-are vânzări neîncasate și nici încasări.
              </p>
            ) : (
              <>
                <ul className="crm-card overflow-hidden">
                  {withBalances(ledger.entries, balanceLei).map(({ entry, after }) => (
                    <li
                      key={`${entry.kind}-${entry.id}`}
                      className="flex items-center gap-3 border-t border-(--c-line-2) px-4 py-2.5 text-sm first:border-t-0"
                    >
                      <div className="min-w-0 flex-1 leading-snug">
                        <p className="text-pretty">{entry.label}</p>
                        <p className="text-xs text-(--c-muted)">{formatDate(new Date(entry.date))}</p>
                      </div>
                      {entry.kind === "PAYMENT" && !entry.lockedByPaymentAccount ? (
                        <DeletePayment
                          id={entry.id}
                          onDeleted={() =>
                            setLedger((current) =>
                              current && { ...current, entries: current.entries.filter((one) => one.id !== entry.id) },
                            )
                          }
                        />
                      ) : null}
                      <div className="shrink-0 text-right leading-snug tabular-nums">
                        <p className={`font-semibold ${entry.amountLei < 0 ? "text-(--c-green)" : ""}`}>
                          {entry.amountLei > 0 ? "+" : ""}
                          {formatMoney(entry.amountLei)} lei
                        </p>
                        <p className="text-xs text-(--c-muted)">sold {formatMoney(after)}</p>
                      </div>
                    </li>
                  ))}
                </ul>
                {ledger.complete ? null : (
                  <p className="text-xs text-(--c-muted)">Se văd ultimele {ledger.entries.length} de mișcări.</p>
                )}
              </>
            )}
          </div>
        </OperationDrawer>
      ) : null}
    </>
  );
}

function sumOf(entries: LedgerEntry[], kind: LedgerEntry["kind"]) {
  return entries.reduce((sum, entry) => (entry.kind === kind ? sum + entry.amountLei : sum), 0);
}

function DeletePayment({ id, onDeleted }: { id: string; onDeleted: () => void }) {
  return (
    <form
      action={rowAction(deletePartnerPaymentAction, onDeleted)}
      onSubmit={(event) => {
        if (!window.confirm("Ștergi încasarea? Soldul partenerului se recalculează.")) {
          event.preventDefault();
        }
      }}
    >
      <input name="paymentId" type="hidden" value={id} />
      <DeleteIconSubmit />
    </form>
  );
}
