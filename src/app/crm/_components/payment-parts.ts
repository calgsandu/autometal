import { salePaymentMethodLabel, type SalePaymentMethodStatus } from "@/lib/operations/sale-payment-method";
import type { DayCloseData } from "@/lib/reports/day-close";
import { formatMoney } from "./format";
import type { BandPart, PartTone } from "./ui";

/** Fiecare metodă de plată are aceeași culoare pe toate paginile. */
export function paymentTone(method: SalePaymentMethodStatus): PartTone {
  if (method === "CASH") return "green";
  if (method === "CARD") return "blue";
  if (method === "TRANSFER") return "lilac";
  if (method === "CREDIT") return "yellow";
  return "gray";
}

/** Vânzările zilei împărțite după cum s-au plătit; metodele nefolosite lipsesc. */
export function paymentParts(methods: DayCloseData["methods"]): BandPart[] {
  const rows: [SalePaymentMethodStatus, { lei: number }][] = [
    ["CASH", methods.cash],
    ["CARD", methods.card],
    ["TRANSFER", methods.transfer],
    ["CREDIT", methods.credit],
    [null, methods.unspecified],
  ];
  return rows
    .filter(([, { lei }]) => lei > 0)
    .map(([method, { lei }]) => ({
      label: salePaymentMethodLabel(method),
      value: `${formatMoney(lei)} lei`,
      amount: lei,
      tone: paymentTone(method),
    }));
}
