/**
 * Formatările comune ale CRM-ului. Erau definite în pagina monolitică; acum
 * fiecare secțiune are ruta ei și le importă de aici.
 */

export const CRM_TIME_ZONE = "Europe/Chisinau";

const dateFormat = new Intl.DateTimeFormat("ro-MD", {
  timeZone: CRM_TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

export const dateTimeFormat = new Intl.DateTimeFormat("ro-MD", {
  timeZone: CRM_TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

const isoDayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: CRM_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function formatChisinauDay(value: Date = new Date()) {
  return isoDayFormat.format(value);
}

// „2.450", dar „75.360,50": banii au două zecimale sau niciuna.
const moneyFormat = new Intl.NumberFormat("ro-MD", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  trailingZeroDisplay: "stripIfInteger",
});
const numberFormat = new Intl.NumberFormat("ro-MD", { maximumFractionDigits: 0 });

export function formatDate(value: Date) {
  return dateFormat.format(value);
}

export function formatMoney(value: { toString(): string } | number | null) {
  if (value === null || value === undefined) return "-";
  const numeric = Number(value);
  return Number.isFinite(numeric) ? moneyFormat.format(numeric) : "-";
}

export function formatNumber(value: number | null | undefined) {
  return value === null || value === undefined ? "-" : numberFormat.format(value);
}

/** „o vânzare", „5 vânzări", „21 de vânzări": de la 20 în sus, româna cere „de". */
export function countOf(count: number, one: string, many: string) {
  if (count === 1) return one;
  const tail = Math.abs(count) % 100;
  return `${formatNumber(count)} ${count === 0 || (tail > 0 && tail < 20) ? "" : "de "}${many}`;
}

/**
 * Eticheta documentului. Transferul e o pereche de ajustări legate prin
 * `transferGroupId`; o ajustare fără pereche vine din inventar sau import.
 */
export function formatDocumentType(doc: { type: string; transferGroupId?: string | null }) {
  if (doc.type === "RECEIPT") return "Recepție";
  if (doc.type === "SALE") return "Vânzare";
  if (doc.type === "RETURN") return "Retur";
  return doc.transferGroupId ? "Transfer" : "Ajustare";
}

export function formatYearLabel(
  yearStart: number | null,
  yearEnd: number | null,
  yearOpenEnded: boolean,
) {
  if (!yearStart && !yearEnd) return "-";
  if (yearOpenEnded) return `${yearStart}+`;
  return [yearStart, yearEnd].filter(Boolean).join("-");
}

export function signedNumber(value: number) {
  return value > 0 ? `+${value}` : value < 0 ? `−${-value}` : "0";
}

export function formatFormValue(
  value: { toString(): string } | number | null | undefined,
) {
  return value === null || value === undefined ? "" : value.toString();
}
