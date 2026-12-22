import type { CatalogLocale } from "@/lib/vitrina/i18n";

/**
 * Categoriile sunt la singular în baza de date („Prag”, „Arcă”). Titlurile și
 * frazele au nevoie de plural; ce lipsește de aici rămâne cum e în catalog.
 */
const PLURALS: Record<string, Record<CatalogLocale, string>> = {
  Prag: { ro: "praguri", ru: "пороги" },
  Panou: { ro: "panouri", ru: "панели" },
  Arcă: { ro: "arce", ru: "арки" },
  Aripă: { ro: "aripi", ru: "крылья" },
  Carenaj: { ro: "carenaje", ru: "подкрылки" },
  Semnalizator: { ro: "semnalizatoare", ru: "указатели поворота" },
  Jgheab: { ro: "jgheaburi", ru: "желоба" },
  Sticlă: { ro: "sticle de far și stop", ru: "стёкла фар и фонарей" },
  Scară: { ro: "scări", ru: "подножки" },
  Stop: { ro: "stopuri", ru: "задние фонари" },
  Ștergător: { ro: "ștergătoare", ru: "стеклоочистители" },
  Bară: { ro: "bare de protecție", ru: "бамперы" },
  Mâner: { ro: "mânere", ru: "ручки" },
  Etanșant: { ro: "etanșanți de ușă", ru: "уплотнители дверей" },
  Rolă: { ro: "role de ușă glisantă", ru: "ролики сдвижной двери" },
  Far: { ro: "faruri", ru: "фары" },
  Oglindă: { ro: "oglinzi", ru: "зеркала" },
  Clapete: { ro: "clapete de noroi", ru: "брызговики" },
  "Prag + arcă": { ro: "praguri cu arcă", ru: "пороги с аркой" },
  Capac: { ro: "capace", ru: "крышки" },
  Grilă: { ro: "grile", ru: "решётки" },
  Podea: { ro: "podele", ru: "панели пола" },
  Gabarit: { ro: "lămpi de gabarit", ru: "габаритные фонари" },
  Scut: { ro: "scuturi de motor", ru: "защита двигателя" },
  Suport: { ro: "suporturi", ru: "кронштейны" },
  Reflector: { ro: "reflectoare", ru: "отражатели" },
  Lacăt: { ro: "lacăte", ru: "замки" },
  Lamelă: { ro: "lamele de ștergător", ru: "резинки стеклоочистителя" },
  Mastica: { ro: "mastică", ru: "мастика" },
  Movil: { ro: "movil", ru: "мовиль" },
  Capotă: { ro: "capote", ru: "капоты" },
  Ușă: { ro: "uși", ru: "двери" },
};

/** „praguri”, sau null când categoria nu are un plural scris aici. */
export function pluralType(sourceName: string, locale: CatalogLocale): string | null {
  return PLURALS[sourceName]?.[locale] ?? null;
}

/** „praguri, panouri, arce și aripi”: primele categorii cu plural, în ordinea primită. */
export function listTypes(sourceNames: string[], locale: CatalogLocale, limit = 4): string {
  const names = sourceNames.flatMap((name) => pluralType(name, locale) ?? []).slice(0, limit);
  return new Intl.ListFormat(locale, { type: "conjunction" }).format(names);
}

export function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
