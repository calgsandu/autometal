/** Categoriile principale: numele din baza de date și piesa decupată care le reprezintă. */
export const MAIN_TYPES: { type: string; slug: string }[] = [
  { type: "Panou", slug: "p41711-1w" },
  { type: "Arcă", slug: "p45113-1" },
  { type: "Aripă", slug: "p41723-1d" },
  { type: "Prag", slug: "p14902-1" },
  { type: "Podea", slug: "p13735-1z" },
  { type: "Prag + arcă", slug: "p23536-1" },
  { type: "Scară", slug: "p23522-3" },
  { type: "Jgheab", slug: "p14971-1" },
];

/** Categorii mari fără poze de produs: le reprezintă poze pe care site-ul le are deja. */
const OTHER_CUTOUTS: Record<string, string> = {
  Carenaj: "/vitrina/piese/carenaj.webp",
  Ștergător: "/modele/decupate/universal__stergatoare.webp",
};

/** Piesa decupată a unei categorii, null pentru cele fără. */
export function typeCutout(sourceName: string) {
  const main = MAIN_TYPES.find((entry) => entry.type === sourceName);
  return main ? `/vitrina/piese/${main.slug}.webp` : (OTHER_CUTOUTS[sourceName] ?? null);
}

/**
 * Mașina care se desface în piese pe prima pagină: Sprinter 95–06 cu bază medie, văzut din
 * stânga. Toate piesele sunt ale lui, de pe stânga (L), cu poză proprie decupată în
 * public/vitrina/piese/. Unde stă fiecare pe mașină: `SPREAD` din exploded.tsx.
 */
export const EXPLODED = {
  car: "Mercedes-Benz Sprinter",
  image: "/vitrina/masini/sprinter-curat.webp",
  parts: [
    { code: "P14921 1W", slug: "p14921-1w", name: { ro: "Panou ușă față", ru: "Панель передней двери" } },
    { code: "P14911 1W", slug: "p14911-1w", name: { ro: "Panou lateral", ru: "Боковая панель" } },
    { code: "P14952 1", slug: "p14952-1", name: { ro: "Panou înainte de roată", ru: "Панель перед колесом" } },
    { code: "P14962 1", slug: "p14962-1", name: { ro: "Panou după roată", ru: "Панель за колесом" } },
    { code: "P14981 1", slug: "p14981-1", name: { ro: "Panou ușă spate", ru: "Панель задней двери" } },
    { code: "P14903 1", slug: "p14903-1", name: { ro: "Arcă față", ru: "Передняя арка" } },
    { code: "P14922 1", slug: "p14922-1", name: { ro: "Scară ușă față", ru: "Подножка передней двери" } },
    { code: "P14902 1", slug: "p14902-1", name: { ro: "Prag ușă față", ru: "Порог передней двери" } },
    { code: "P14911 1M", slug: "p14911-1m", name: { ro: "Prag lateral", ru: "Боковой порог" } },
    { code: "P14913 0", slug: "p14913-0", name: { ro: "Arcă spate", ru: "Задняя арка" } },
  ],
};
