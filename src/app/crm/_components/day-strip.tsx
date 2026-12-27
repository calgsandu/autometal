import { getDailySales, stripDays, usualDayLei } from "@/lib/reports/daily-sales";
import { BarStrip } from "./bar-strip";
import { countOf, formatChisinauDay, formatMoney, formatNumber } from "./format";

/* Cheile sunt zile calendaristice, deci se citesc și se scriu în UTC: altfel, la vest
   de Greenwich, „2026-12-27" ar deveni 26 decembrie. */
const tipFormat = new Intl.DateTimeFormat("ro-MD", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
const rangeFormat = new Intl.DateTimeFormat("ro-MD", { timeZone: "UTC", day: "numeric", month: "long" });
const monthFormat = new Intl.DateTimeFormat("ro-MD", { timeZone: "UTC", month: "short" });

/** Ultimele patru săptămâni, câte o bară pe zi. O apeși și pagina arată ziua aceea. */
export async function DayStrip({ dayKey, basePath }: { dayKey: string; basePath: string }) {
  const todayKey = formatChisinauDay();
  const keys = stripDays(dayKey, todayKey);
  const end = new Date(`${keys.at(-1)}T00:00:00`);
  end.setDate(end.getDate() + 1);
  const days = await getDailySales(new Date(`${keys[0]}T00:00:00`), end);
  const byDay = new Map(days.map((day) => [day.key, day]));
  const usual = usualDayLei(days, todayKey);

  return (
    <div className="min-w-0">
      <p className="flex flex-wrap items-center justify-between gap-x-6 text-xs text-(--c-muted)">
        <span>
          Vânzări pe zile<span className="max-sm:hidden">, {rangeFormat.format(new Date(keys[0]))} – {rangeFormat.format(new Date(keys.at(-1)!))}</span>
        </span>
        {usual ? (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-5 border-t-[1.5px] border-dashed border-(--c-line-strong)" aria-hidden="true" />o zi obișnuită,{" "}
            {formatNumber(usual)} lei
          </span>
        ) : null}
      </p>
      <BarStrip
        label="Vânzări pe zile"
        usual={usual}
        format={(lei) => formatNumber(lei)}
        bars={keys.map((key) => {
          const date = new Date(key);
          const { count = 0, lei = 0 } = byDay.get(key) ?? {};
          return {
            key,
            label: key.endsWith("-01") ? `1 ${monthFormat.format(date).replace(".", "")}` : String(date.getUTCDate()),
            value: lei,
            tip:
              count === 0
                ? `${tipFormat.format(date)}: fără vânzări`
                : `${tipFormat.format(date)}: ${formatMoney(lei)} lei, ${countOf(count, "o vânzare", "vânzări")}`,
            href: key === todayKey ? basePath : `${basePath}?day=${key}`,
            current: key === dayKey,
          };
        })}
      />
    </div>
  );
}
