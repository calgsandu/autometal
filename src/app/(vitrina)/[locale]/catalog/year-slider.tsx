"use client";

/**
 * Cursorul „Anul mașinii”: fiecare bară e un an, cât de multe modele din el au piese.
 * Anul ales merge cu degetul. Stă pe prima pagină și în pagina unei mărci.
 */
export function YearSlider({
  counts,
  first,
  year,
  onChange,
  label,
  hint,
  className = "",
  lit = true,
}: {
  /** Câte modele are fiecare an, începând cu `first`. */
  counts: number[];
  first: number;
  year: number;
  onChange: (year: number) => void;
  label: string;
  /** Cum se folosește; în pagina mărcii se înțelege din bare. */
  hint?: string;
  className?: string;
  /** Fals cât timp nu s-a ales niciun an: nicio bară nu e aprinsă. */
  lit?: boolean;
}) {
  const highest = Math.max(1, ...counts);
  const at = (year - first) / Math.max(1, counts.length - 1);
  return (
    <div>
      <div className={`relative ${className}`}>
        <output
          htmlFor="an"
          className={`v-display absolute top-0 -translate-x-1/2 text-3xl leading-none tabular-nums transition-opacity md:text-4xl ${lit ? "" : "opacity-0"}`}
          style={{ left: `clamp(2.2rem, calc(11px + (100% - 22px) * ${at.toFixed(4)}), calc(100% - 2.2rem))` }}
        >
          {year}
        </output>
        <div aria-hidden className="absolute inset-x-[11px] bottom-6 top-11 flex items-end gap-px md:top-14 md:gap-[3px]">
          {counts.map((count, offset) => (
            <span
              key={first + offset}
              className={`flex-1 rounded-t-[2px] transition-[background-color] duration-150 ${lit && first + offset === year ? "bg-(--c-accent)" : "bg-[#cbd6ee]"}`}
              style={{ height: `${Math.max(3, (count / highest) * 100)}%` }}
            />
          ))}
        </div>
        <input
          id="an"
          type="range"
          min={first}
          max={first + counts.length - 1}
          value={year}
          onChange={(event) => onChange(Number(event.target.value))}
          aria-label={label}
          className="v-range absolute inset-x-0 bottom-0 h-full w-full"
        />
      </div>
      <div className="mt-2 flex justify-between px-1 text-(--c-muted)">
        <span>{first}</span>
        {hint ? <span>{hint}</span> : null}
        <span>{first + counts.length - 1}</span>
      </div>
    </div>
  );
}
