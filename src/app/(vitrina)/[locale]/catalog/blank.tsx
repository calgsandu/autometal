import type { ReactNode } from "react";

/** Un cuvânt dintr-o propoziție care se alege dintr-o listă: „din [2004]”. */
export function Blank({
  label,
  text,
  empty,
  lit = false,
  value,
  after,
  onChange,
  children,
}: {
  label: string;
  /** Cuvântul care se vede în propoziție. */
  text: string;
  empty: boolean;
  lit?: boolean;
  value: string;
  /** Semnul de după cuvânt: rămâne lipit de el, nu cade singur pe rândul următor. */
  after?: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <span className="whitespace-nowrap">
      <span className="v-blank" data-empty={empty ? "" : undefined} data-lit={lit ? "" : undefined}>
        <span aria-hidden>{text}</span>
        <svg aria-hidden viewBox="0 0 12 8" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="m1.5 1.5 4.5 4.5 4.5-4.5" />
        </svg>
        <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
          {children}
        </select>
      </span>
      {after}
    </span>
  );
}
