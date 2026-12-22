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

/** Prima zi a lunii cu `monthsBack` luni în urmă, fără bug-ul de overflow `setMonth` pe zilele 29–31. */
export function firstOfMonthOffset(now: Date, monthsBack: number): Date {
  const [yearStr, monthStr] = formatDateInputValue(now).split("-");
  const year = Number(yearStr);
  const monthIndex = Number(monthStr) - 1;
  return new Date(year, monthIndex - monthsBack, 1, 0, 0, 0, 0);
}
