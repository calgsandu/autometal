import type { CatalogLocale } from "@/lib/vitrina/i18n";

/**
 * Denumirile vin din prețuri exact cum au fost tastate: „Prag / lung / întreg / L”,
 * uneori cu note interne lipite la coadă („/ nu mai comandăm /”, „/ 2buc 15 euro /”,
 * „/133/”). În vitrină arătăm „Prag, lung, întreg, stânga”, fără note. Datele rămân neatinse.
 */
const INTERNAL_NOTE = /^\d+$|comand[aă]|заказыва|euro|евро|(buc|шт)\.?\s*-+\s*\d/i;

const SIDES: Record<CatalogLocale, { L: string; R: string; any: string; both: string }> = {
  ro: { L: "stânga", R: "dreapta", any: "stânga sau dreapta", both: "stânga + dreapta" },
  ru: { L: "левая сторона", R: "правая сторона", any: "левая или правая сторона", both: "обе стороны" },
};

export function partTitle(raw: string, locale: CatalogLocale = "ro"): string {
  const side = SIDES[locale];
  return raw
    // Bara e separator doar lângă un spațiu sau la capăt; „4/5uși” rămâne întreg.
    .split(/\s+\/\s*|\s*\/\s+|^\/|\/$/)
    .map((part) => part.trim().replace(/\s+/g, " "))
    .filter((part) => part && !INTERNAL_NOTE.test(part))
    .map((part) =>
      part
        .replace(/^([LR]) \d+\/\d+$/, "$1")
        .replace(/(^|\s)1\s?(set|комплект)==/i, "$1$2 ")
        .replace(/(^|\s)L==?R(?=\s|$)/, `$1${side.any}`)
        .replace(/(^|\s)L\+\+?R(?=\s|$)/, `$1${side.both}`)
        .replace(/(^|\s)([LR])(?=\s|$)/, (_, space: string, letter: "L" | "R") => space + side[letter])
        .replace(/==/g, "/")
        // „Scară++++prag interior” → „Scară + prag interior”.
        .replace(/\s*\+{2,}\s*/g, " + ")
        .replace(/(\d)(uși|ușă|buc)/g, "$1 $2"),
    )
    .join(", ");
}

type PairPart = { externalCode: string | null; description: string };

/** Aceeași piesă pentru partea cealaltă: denumire în oglindă și cod diferit printr-un singur caracter. */
export function isOtherSide(a: PairPart, b: PairPart): boolean {
  const codeA = a.externalCode?.trim() ?? "";
  const codeB = b.externalCode?.trim() ?? "";
  if (!codeA || codeA.length !== codeB.length) return false;
  if ([...codeA].filter((char, index) => char !== codeB[index]).length !== 1) return false;
  const titleA = partTitle(a.description);
  const mirrored = titleA.replace(/stânga|dreapta/, (word) => (word === "stânga" ? "dreapta" : "stânga"));
  return mirrored !== titleA && mirrored === partTitle(b.description);
}
