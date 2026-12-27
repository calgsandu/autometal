import { DriveCar } from "@/app/(vitrina)/[locale]/catalog/drive-car";
import { VEHICLES } from "@/app/(vitrina)/[locale]/catalog/vehicles";
import { salePaymentMethodLabel } from "@/lib/operations/sale-payment-method";
import type { DayCloseData } from "@/lib/reports/day-close";
import { formatMoney } from "../_components/format";
import { paymentParts, paymentTone } from "../_components/payment-parts";
import { PartLegend, partToneCls } from "../_components/ui";

const van = VEHICLES.find((vehicle) => vehicle.id === "t4")!;

/**
 * Drumul zilei: fiecare vânzare e o bucată de drum, lungă cât suma ei și colorată
 * după plată, iar duba stă la capătul lor. Semnul de pe margine e o zi obișnuită.
 * Aceleași vânzări sunt scrise, una sub alta, în „Mișcările zilei".
 */
export function DayRoad({
  sales,
  methods,
  usualLei,
}: {
  sales: DayCloseData["sales"];
  methods: DayCloseData["methods"];
  usualLei: number | null;
}) {
  const today = sales.reduce((sum, sale) => sum + sale.totalLei, 0);
  const full = Math.max(today * 1.04, (usualLei ?? 0) * 1.15, 1);
  const share = (lei: number) => (lei / full) * 100;
  const starts = sales.map((_, index) => sales.slice(0, index).reduce((sum, sale) => sum + sale.totalLei, 0));

  return (
    <div>
      <div className="crm-road">
        {usualLei ? (
          <div className="crm-road-mark" data-left={share(usualLei) > 55 ? "" : undefined} style={{ left: `${share(usualLei)}%` }}>
            <span>o zi obișnuită, {formatMoney(Math.round(usualLei))} lei</span>
          </div>
        ) : null}
        <div className="crm-road-van" style={{ left: `max(var(--van), ${share(today)}%)` }}>
          <DriveCar vehicle={van} body="t4-curat" sizes="180px" eager />
        </div>
        <ol className="crm-road-lane" aria-label="Vânzările de azi, în ordine">
          {sales.map((sale, index) => (
            <li
              key={sale.id}
              className={partToneCls[paymentTone(sale.paymentMethod)]}
              data-end={share(starts[index]) > 60 ? "" : undefined}
              style={{ width: `${share(sale.totalLei)}%` }}
            >
              <span className="crm-tip">
                {sale.time ? `${sale.time}, ` : ""}vânzarea #{sale.number}
                {sale.partnerName ? `, ${sale.partnerName}` : ""}: {formatMoney(sale.totalLei)} lei,{" "}
                {salePaymentMethodLabel(sale.paymentMethod).toLowerCase()}
              </span>
            </li>
          ))}
        </ol>
      </div>
      <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1 text-sm">
        <PartLegend parts={paymentParts(methods)} className="mt-0" />
        {usualLei ? (
          <p className="text-(--c-muted)">
            {today === 0
              ? "Ziua abia începe."
              : today >= usualLei
                ? `Cu ${formatMoney(Math.round(today - usualLei))} lei peste o zi obișnuită.`
                : `Mai sunt ${formatMoney(Math.round(usualLei - today))} lei până la o zi obișnuită.`}
          </p>
        ) : null}
      </div>
    </div>
  );
}
