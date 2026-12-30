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
        // Plusul e tastat dublu în prețuri: „față++spate”, „ARIPĂ SPATE+++LATERALĂ”.
        .replace(/\s*\+{2,}\s*/g, " + ")
        .replace(/(^|\s)([LR])(?=\s|$)/, (_, space: string, letter: "L" | "R") => space + side[letter])
        .replace(/==/g, "/")
        .replace(/(\d)(uși|ușă|buc)/g, "$1 $2")
        // Mărimile, scrise ca la carte și nerupte între rânduri: „73 cm”, „73×143 cm”.
        .replace(/(\d)\s*[xXхХ]\s*(?=\d)/g, "$1×")
        .replace(/(\d)\s*(cm|mm|см|мм)(?=[\s/]|$)/gi, "$1\u00a0$2"),
    )
    .join(", ");
}

export type PartSize = { height: string | null; length: string | null };

/**
 * Cotele scrise în denumire: „înălțime 80cm”, „98X143cm” (înălțime × lungime), „2900mm”.
 * „20 x 25cm” sau „5X400” nu spun care e care, deci nu se iau.
 */
export function partSize(raw: string, locale: CatalogLocale = "ro"): PartSize | null {
  const [cm, mm] = locale === "ru" ? ["см", "мм"] : ["cm", "mm"];
  const both = raw.match(/(\d{2,3})\s*X\s*(\d{3}(?:,\d+)?)/i);
  const height = raw.match(/înălțime[a-z]*\s+(\d{1,3})\s*cm/i)?.[1] ?? both?.[1];
  const length = raw.match(/(?:^|\D)(\d{4})\s*mm/i)?.[1];
  if (!height && !length) return null;
  return {
    height: height ? `${height} ${cm}` : null,
    length: length ? `${length} ${mm}` : both ? `${both[2]} ${cm}` : null,
  };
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
