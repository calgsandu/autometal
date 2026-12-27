"use client";

/**
 * Cursorul „Anul mașinii”: fiecare bară e un an, cât de multe modele din el au piese.
 * Stă pe fond închis, pe prima pagină și în pagina unei mărci.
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
  hint: string;
  className?: string;
  /** Fals cât timp nu s-a ales niciun an: nicio bară nu e aprinsă. */
  lit?: boolean;
}) {
  const highest = Math.max(1, ...counts);
  return (
    <div>
      <div className={`relative ${className}`}>
        <div aria-hidden className="absolute inset-x-[11px] bottom-6 top-0 flex items-end gap-px md:gap-[3px]">
          {counts.map((count, offset) => (
            <span
              key={first + offset}
              className={`flex-1 transition-[background-color] duration-150 ${lit && first + offset === year ? "bg-white" : "bg-white/25"}`}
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
      <div className="mt-2 flex justify-between px-1 text-white/75">
        <span>{first}</span>
        <span>{hint}</span>
        <span>{first + counts.length - 1}</span>
      </div>
    </div>
  );
}
