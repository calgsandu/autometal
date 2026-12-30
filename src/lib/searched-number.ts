/**
 * „412” sau „#412” → 412; orice altceva → null. Baza ține numerele pe 4 octeți: un cod de
 * piesă (9066370135), un telefon sau un IDNO scris în aceeași căsuță o depășea, iar toată
 * căutarea cădea. Peste 9 cifre nu mai e nici număr de document, nici an.
 */
export function searchedNumber(text: string): number | null {
  const digits = /^#?\s*(\d{1,9})$/.exec(text.trim())?.[1];
  return digits ? Number(digits) : null;
}
