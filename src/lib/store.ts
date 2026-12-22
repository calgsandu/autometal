/**
 * Magazinul, așa cum îl vede clientul (site și reclame). Stă în alt fișier decât
 * `COMPANY` dinadins: ce importă o componentă din browser ajunge întreg în
 * JavaScript-ul public, iar acolo nu are ce căuta contul bancar al firmei.
 */
export const STORE = {
  phone: "068 677 885",
  phoneHref: "tel:+37368677885",
  mapsUrl: "https://www.google.com/maps/search/?api=1&query=Calea+Orheiului+112+Chisinau",
} as const;
