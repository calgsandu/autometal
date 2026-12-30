export type StoreHours = {
  days: ("Mo" | "Tu" | "We" | "Th" | "Fr" | "Sa" | "Su")[];
  label: { ro: string; ru: string };
  opens: string;
  closes: string;
};

/**
 * Magazinul, așa cum îl vede clientul (site și reclame). Stă în alt fișier decât
 * `COMPANY` dinadins: ce importă o componentă din browser ajunge întreg în
 * JavaScript-ul public, iar acolo nu are ce căuta contul bancar al firmei.
 */
export const STORE = {
  phone: "068 677 885",
  phoneHref: "tel:+37368677885",
  /** Adresa de e-mail pentru clienți; null = nu apare nicăieri pe site. */
  email: null as string | null,
  /** Programul, rând cu rând: pe hartă, la întrebări și în datele pentru Google. Gol = nu apare nicăieri. */
  hours: [
    {
      days: ["Mo", "Tu", "We", "Th", "Fr"],
      label: { ro: "Luni–vineri", ru: "Пн–пт" },
      opens: "09:00",
      closes: "17:00",
    },
    {
      days: ["Sa", "Su"],
      label: { ro: "Sâmbătă–duminică", ru: "Сб–вс" },
      opens: "09:00",
      closes: "16:00",
    },
  ] as StoreHours[],
  /** Conturile publice ale magazinului: jos pe site și în datele pentru Google. */
  social: [
    { id: "tiktok", name: "TikTok", url: "https://www.tiktok.com/@autometal.md" },
    { id: "facebook", name: "Facebook", url: "https://www.facebook.com/profile.php?id=61597994215878" },
  ] as const,
  mapsUrl: "https://www.google.com/maps/search/?api=1&query=Calea+Orheiului+112+Chisinau",
};
