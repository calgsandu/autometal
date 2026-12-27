import type { CSSProperties, ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import type { PhotoOf } from "@/lib/vitrina/photos";
import { countOf } from "./format";
import { PartCell } from "./part-cell";

/** Peste atâtea piese, restul se deschid la cerere: o recepție mare nu îngroapă lista. */
const SHOWN_PARTS = 12;

export type SheetPart = Omit<Parameters<typeof PartCell>[0], "photoOf"> & {
  key: string;
  /** Ce stă la capătul rândului: prețul, stocul sau butoanele piesei. */
  side?: ReactNode;
};

/** O foaie de marfă: sus de unde vine și cât e, dedesubt piesele cu pozele lor, pe câte coloane încap. */
export function PartsSheet({
  id,
  title,
  subtitle,
  amount,
  hint,
  actions,
  parts,
  photoOf,
  column,
  shown = SHOWN_PARTS,
}: {
  id?: string;
  title: ReactNode;
  subtitle?: ReactNode;
  amount?: string;
  hint?: string;
  actions?: ReactNode;
  parts: SheetPart[];
  photoOf: PhotoOf;
  /** Lățimea minimă a unei piese, când la capăt are butoane. */
  column?: string;
  /** Câte se văd din prima; lista de adus se vede toată, că se merge cu ea la raft. */
  shown?: number;
}) {
  const list = (rows: SheetPart[]) => (
    <ul className="crm-parts text-sm" style={column ? ({ "--col": column } as CSSProperties) : undefined}>
      {rows.map(({ key, side, ...part }) => (
        <li key={key}>
          <PartCell {...part} photoOf={photoOf} />
          {side}
        </li>
      ))}
    </ul>
  );

  return (
    <article id={id} className="scroll-mt-4 overflow-hidden crm-card">
      <header className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-2 px-4 py-3 ${actions ? "sm:grid-cols-[minmax(0,1fr)_auto_auto]" : ""}`}>
        <div className="min-w-0">
          <h2 className="text-base font-semibold">{title}</h2>
          {subtitle ? <p className="max-w-[75ch] text-pretty text-sm text-(--c-muted)">{subtitle}</p> : null}
        </div>
        {amount ? (
          <p className="whitespace-nowrap text-right font-semibold tabular-nums">
            {amount}
            {hint ? <span className="block text-xs font-normal text-(--c-muted)">{hint}</span> : null}
          </p>
        ) : null}
        {actions ? <div className="flex flex-wrap gap-1.5 max-sm:col-span-full sm:col-start-3">{actions}</div> : null}
      </header>
      {list(parts.slice(0, shown))}
      {parts.length > shown ? (
        <details className="group border-t border-(--c-line-2)">
          <summary className="flex cursor-pointer list-none items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-(--c-accent-strong) [&::-webkit-details-marker]:hidden">
            Încă {countOf(parts.length - shown, "o piesă", "piese")}
            <ChevronDown className="size-4 group-open:rotate-180" aria-hidden="true" />
          </summary>
          {list(parts.slice(shown))}
        </details>
      ) : null}
    </article>
  );
}
