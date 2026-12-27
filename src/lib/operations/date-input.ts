const CHISINAU_ISO_DAY = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Chisinau",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function formatDateInputValue(date: Date = new Date()) {
  return CHISINAU_ISO_DAY.format(date);
}

/** Compară două date strict pe zi calendaristică (Europe/Chisinau), ignorând ora. */
export function compareCalendarDays(a: Date, b: Date): number {
  const keyA = formatDateInputValue(a);
  const keyB = formatDateInputValue(b);
  return keyA < keyB ? -1 : keyA > keyB ? 1 : 0;
}

/**
 * Prima zi a lunii cu `monthsBack` luni în urmă, fără bug-ul de overflow `setMonth`
 * pe zilele 29–31. E miezul nopții în UTC, ca în bază: rapoartele grupează lunile după
 * data stocată, iar pe un server cu alt fus începutul cădea în luna dinainte (raportul
 * de TVA pornea cu o lună mai devreme și pierdea luna curentă).
 */
export function firstOfMonthOffset(now: Date, monthsBack: number): Date {
  const [year, month] = formatDateInputValue(now).split("-").map(Number);
  return new Date(Date.UTC(year, month - 1 - monthsBack, 1));
}

/** Câte zile calendaristice sunt până la `target` (cu minus dacă au trecut), în Europe/Chisinau. */
export function daysUntil(target: Date, now: Date = new Date()): number {
  const day = (date: Date) => Date.parse(`${formatDateInputValue(date)}T00:00:00Z`);
  return Math.round((day(target) - day(now)) / 86_400_000);
}
