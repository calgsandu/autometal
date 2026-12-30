/** „069 123 456" (sau „069 111 222 / 079 333 444") → primul număr valid „+37369123456". */
export function viberPhone(phone: string) {
  const firstSegment = phone.split(/[\/,;|\n]/)[0] ?? phone;
  const digits = firstSegment.replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) return digits.length >= 9 ? digits : null;
  if (digits.startsWith("00")) return digits.length >= 10 ? `+${digits.slice(2)}` : null;
  if (digits.startsWith("373")) return `+${digits}`;
  if (digits.startsWith("0") && digits.length === 9) return `+373${digits.slice(1)}`;
  return digits.length >= 8 && digits.length <= 15 ? `+373${digits}` : null;
}

/** Formatează primul număr de telefon pentru linkuri `tel:`. */
export function telHref(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const normalized = viberPhone(phone);
  return normalized ? `tel:${normalized}` : null;
}
