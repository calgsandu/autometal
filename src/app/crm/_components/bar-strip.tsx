import Link from "next/link";

export type StripBar = {
  key: string;
  /** Sub bară: ziua, săptămâna sau luna. */
  label: string;
  value: number;
  /** Partea de jos a barei, în altă culoare (cât din venit e profit). */
  part?: number;
  /** Apare la trecerea cu mausul; tot el e citit de cititoarele de ecran. */
  tip: string;
  href?: string;
  current?: boolean;
};

/** Ce înseamnă fiecare culoare, deasupra barelor. */
export function StripLegend({ items }: { items: { label: string; part?: boolean }[] }) {
  return (
    <ul className="crm-strip flex flex-wrap gap-x-4 text-xs text-(--c-muted)">
      {items.map((item) => (
        <li key={item.label} className="inline-flex items-center gap-1.5">
          <i className="size-2 rounded-[2px]" data-part={item.part ? "" : undefined} aria-hidden="true" />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

/**
 * Un șir de bare pe timp: zilele de la Vânzări, perioadele din Statistici, lunile
 * de la TVA. HTML simplu, deci merge și fără JavaScript, iar barele pot fi legături.
 * Culorile vin din `--bar*` (vezi `.crm-strip`), altele pe banda albastră.
 */
export function BarStrip({
  bars,
  label,
  usual,
  format,
  phoneBars = 14,
}: {
  bars: StripBar[];
  label: string;
  /** Linia punctată de comparație; numele ei stă în legenda de lângă. */
  usual?: number | null;
  /** Cum se scrie valoarea de deasupra barei celei mai înalte. */
  format: (value: number) => string;
  /** Pe telefon încap mai puține: rămân ultimele. */
  phoneBars?: number;
}) {
  const top = Math.max(...bars.map((bar) => bar.value), usual ?? 0, 1);
  const best = bars.reduce<StripBar | null>((max, bar) => (bar.value > (max?.value ?? 0) ? bar : max), null);

  return (
    <div className="crm-strip">
      <ol aria-label={label}>
        {bars.map((bar, index) => {
          const part = Math.max(Math.min(bar.part ?? 0, bar.value), 0);
          const body = (
            <>
              <span className="crm-strip-plot" aria-hidden="true">
                <span className="crm-strip-bar" style={{ height: `${(Math.max(bar.value, 0) / top) * 100}%` }}>
                  {bar === best ? <b>{format(bar.value)}</b> : null}
                  <i style={{ flexGrow: Math.max(bar.value - part, 0) }} />
                  {part > 0 ? <i data-part="" style={{ flexGrow: part }} /> : null}
                </span>
              </span>
              <span className="crm-strip-label" aria-hidden="true">{bar.label}</span>
              <span className="crm-tip">{bar.tip}</span>
            </>
          );
          return (
            <li
              key={bar.key}
              data-end={index >= bars.length / 2 ? "" : undefined}
              className={index < bars.length - phoneBars ? "max-sm:hidden" : undefined}
            >
              {bar.href ? (
                <Link href={bar.href} aria-current={bar.current ? "true" : undefined} scroll={false}>{body}</Link>
              ) : (
                <span aria-current={bar.current ? "true" : undefined}>{body}</span>
              )}
            </li>
          );
        })}
      </ol>
      {usual ? <span className="crm-strip-usual" aria-hidden="true" style={{ "--at": usual / top } as React.CSSProperties} /> : null}
    </div>
  );
}
