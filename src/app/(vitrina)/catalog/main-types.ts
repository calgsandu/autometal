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

/** Piesa decupată a unei categorii principale, null pentru celelalte. */
export function typeCutout(sourceName: string) {
  const main = MAIN_TYPES.find((entry) => entry.type === sourceName);
  return main ? `/vitrina/piese/${main.slug}.webp` : null;
}
