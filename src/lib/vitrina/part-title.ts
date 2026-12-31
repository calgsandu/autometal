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

type Side = "L" | "R" | "LR";

/**
 * Partea mașinii și denumirea fără ea: „Prag, lung, stânga” → „Prag, lung” + L. La panourile
 * numerotate litera e lipită de cifră („1L”). `LR` e piesa bună pe oricare parte sau setul
 * pentru amândouă. Null când denumirea nu spune nicio parte.
 */
export function splitSide(title: string, locale: CatalogLocale = "ro"): { side: Side; words: string; name: string } | null {
  const { L, R, any, both } = SIDES[locale];
  // Întâi formele lungi: „левая или правая сторона” conține și ea „правая сторона”.
  for (const [side, words] of [["LR", any], ["LR", both], ["L", L], ["R", R]] as const) {
    const glued = side === "LR" ? "" : `|(?<=\\d)${side}(?=[\\s,]|$)`;
    const escaped = words.replace("+", "\\+");
    const name = title.replace(new RegExp(`,?\\s*${escaped}${glued}`, "g"), "").replace(/^[\s,]+/, "");
    if (name !== title) return { side, words, name };
  }
  return null;
}

type SidedPart = { code: string | null; description: string };

/** O denumire fără parte și piesele ei. `words` spune partea cu vorbele din denumire; null la cele fără parte. */
export type PartEntry<Part> = { name: string; cells: { side: Side | null; words: string | null; part: Part }[] };

/** „P45323 3” și „P45323 4”: la același producător, părțile diferă printr-un singur caracter. */
const areNeighbours = (a: string | null, b: string | null) =>
  a != null && b != null && a.length === b.length && [...a].filter((char, index) => char !== b[index]).length === 1;

/**
 * Pune împreună stânga și dreapta aceleiași piese, pe locul celei care apare întâi. `same` spune
 * ce mai trebuie să fie la fel în afară de denumire: mașina și anii. `parts` au denumirea arătată.
 */
export function joinSides<Part extends SidedPart>(
  parts: Part[],
  locale: CatalogLocale,
  same: (part: Part) => string | null,
): PartEntry<Part>[] {
  const named = new Map<string, Record<"L" | "R", Part[]>>();
  const splits = new Map<Part, NonNullable<ReturnType<typeof splitSide>>>();
  for (const part of parts) {
    const split = splitSide(part.description, locale);
    if (!split) continue;
    splits.set(part, split);
    if (split.side === "LR") continue;
    const key = `${split.name}|${same(part)}`;
    if (!named.has(key)) named.set(key, { L: [], R: [] });
    named.get(key)![split.side].push(part);
  }

  const pairs = new Map<Part, [Part, Part]>();
  for (const { L, R } of named.values()) {
    // Întâi codurile vecine; ce rămâne se potrivește în ordine.
    for (const close of [true, false]) {
      for (const left of L) {
        if (pairs.has(left)) continue;
        const right = R.find((part) => !pairs.has(part) && (!close || areNeighbours(left.code, part.code)));
        if (right) for (const part of [left, right]) pairs.set(part, [left, right]);
      }
    }
  }

  const shown = new Set<Part>();
  return parts.flatMap((part) => {
    if (shown.has(part)) return [];
    const together = pairs.get(part) ?? [part];
    for (const one of together) shown.add(one);
    return {
      name: splits.get(part)?.name ?? part.description,
      cells: together.map((one) => ({ side: splits.get(one)?.side ?? null, words: splits.get(one)?.words ?? null, part: one })),
    };
  });
}

type ListPart = SidedPart & {
  isLocal: boolean;
  /** Rândul mic de sub denumire: mașina sau anii ei. */
  meta?: string | null;
  years?: string | null;
};

/** O intrare cum se scrie în listă. `exact`: alta arată la fel, deci se scrie și ce le deosebește. */
export type ListEntry<Part> = PartEntry<Part> & { meta: string | null; exact: boolean };

/** Valorile diferite ale lui `value`, pe grupuri cu aceeași `key`. */
function distinct<T>(items: T[], key: (item: T) => string, value: (item: T) => string) {
  const groups = new Map<string, Set<string>>();
  for (const item of items) groups.set(key(item), (groups.get(key(item)) ?? new Set()).add(value(item)));
  return groups;
}

/**
 * Perechile unei liste, cu cât mai puțin text pe ele: anii apar doar unde două piese
 * ar arăta la fel, iar „stânga sau dreapta” nu se scrie, fiindcă nu e nimic de ales. Ce arată
 * la fel și cu ele e aceeași piesă, trecută de două ori: rămâne una.
 */
export function listEntries<Part extends ListPart>(
  parts: Part[],
  locale: CatalogLocale,
  same: (part: Part) => string | null,
  /** Câte intrări se arată cel mult; se compară doar ele între ele. */
  limit?: number,
): ListEntry<Part>[] {
  type Entry = PartEntry<Part>;
  const short = ({ name, cells }: Entry) => `${name}|${cells[0].part.meta}`;
  const long = (entry: Entry) => `${short(entry)}|${entry.cells[0].part.years}`;
  const marks = ({ cells }: Entry) => cells.map(({ words, part }) => `${words}|${part.isLocal}`).join();
  const codes = ({ cells }: Entry) => cells.map(({ part }) => part.code).join();

  const seen = new Set<string>();
  const entries = joinSides(parts, locale, same)
    .filter((entry) => {
      const look = `${long(entry)}|${marks(entry)}|${codes(entry)}`;
      return !seen.has(look) && seen.add(look);
    })
    .slice(0, limit);
  const years = distinct(entries, short, long);
  const twins = distinct(entries, long, marks);
  return entries.map((entry) => {
    const { part } = entry.cells[0];
    const meta = [part.meta, years.get(short(entry))!.size > 1 ? part.years : null].filter(Boolean).join(", ");
    return {
      name: entry.name,
      cells: entry.cells.map((cell) => (cell.words === SIDES[locale].any ? { ...cell, side: null, words: null } : cell)),
      meta: meta || null,
      exact: twins.get(long(entry))!.size > 1,
    };
  });
}
