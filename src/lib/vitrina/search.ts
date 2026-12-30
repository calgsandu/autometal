/**
 * Potrivirea căutării din vitrină. Clientul scrie „praguri vito”, „usa sprinter”
 * sau „пороги вито”, iar în catalog e „Prag”, „ușă”, „Порог”: comparăm fără
 * diacritice, pe rădăcina cuvântului, cu numele de mașini scrise și în rusă.
 */
const CYRILLIC_CARS: Record<string, string> = {
  ауди: "audi", бмв: "bmw", вито: "vito", гольф: "golf", дачия: "dacia", дача: "dacia",
  логан: "logan", мерседес: "mercedes", опель: "opel", пассат: "passat", рено: "renault",
  спринтер: "sprinter", транзит: "transit", форд: "ford", фольксваген: "volkswagen", шкода: "skoda",
};

// Fără diacritice, „fără găuri” ar ieși la „faruri”; iar în „partea stângă”, doar „stânga” spune ceva.
const isNoise = (word: string) => /^(fara|partea?)$/.test(word);

/** Partea mașinii, în textul piesei: în prețuri e doar o literă. */
export const SIDE_WORDS = { L: "stanga", R: "dreapta", LR: "stanga dreapta" };

/** „stângă”, „stg”, „левый” → „stanga”: în căutare, cuvântul din `SIDE_WORDS`. */
function sideWord(term: string) {
  if (/^(stanga?|stg|лев\p{L}{0,2})$/u.test(term)) return SIDE_WORDS.L;
  if (/^(dreapta?|drept|dr|прав\p{L}{0,2})$/u.test(term)) return SIDE_WORDS.R;
  return term;
}

const SUFFIXES = [
  "urile", "uri", "ile", "ii", "le", "ul", "i", "e", "a",
  "ья", "ье", "ов", "ей", "и", "ы", "а", "о", "ь", "я",
];

export function fold(text: string): string {
  return text
    .toLowerCase()
    .replace(/й/g, "и")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function stem(word: string): string {
  const suffix = SUFFIXES.find((end) => word.endsWith(end) && word.length - end.length >= 3);
  return suffix ? word.slice(0, -suffix.length) : word;
}

/** O piesă pregătită pentru căutare: textul și codurile sunt deja normalizate. */
export type SearchEntry = {
  text: string;
  words: string[];
  codes: string[];
  years: { yearStart: number | null; yearEnd: number | null; yearOpenEnded: boolean }[];
};

export function searchEntry(
  text: string[],
  codes: (string | null)[],
  years: SearchEntry["years"],
): SearchEntry {
  const folded = fold(text.join(" "));
  return {
    text: folded,
    words: folded.split(/\P{L}+/u).filter((word) => !isNoise(word)), // „4/5uși” conține cuvântul „uși”
    codes: codes.filter((code) => code != null).map(compact),
    years,
  };
}

function searchTerms(query: string) {
  return fold(query)
    .split(/[\s,;/]+/)
    .map((term) => CYRILLIC_CARS[term] ?? sideWord(term))
    .filter((term) => term.length >= 2 && !isNoise(term));
}

/**
 * Cât de mult numește căutarea chiar categoria piesei: la „aripa golf” vin întâi
 * aripile, apoi arcele de aripă. `names` e numele categoriei în cele două limbi.
 */
export function typeRank(query: string, names: string[]): number {
  const roots = searchTerms(query).map(stem);
  return Math.max(
    ...names.map((name) => {
      const words = fold(name).split(/\P{L}+/u).filter(Boolean);
      const named = words.filter((word) => roots.includes(stem(word))).length;
      return named === 0 ? 0 : named / words.length + named / 10;
    }),
  );
}

/** Întoarce funcția care verifică o piesă sau null dacă nu e nimic de căutat. */
export function buildMatcher(query: string): ((entry: SearchEntry) => boolean) | null {
  const terms = searchTerms(query);
  if (terms.length === 0) return null;
  // „P41704 2” și „P417042” sunt același cod.
  const compactQuery = compact(query);

  return ({ text, words, codes, years }) => {
    if (/\d/.test(compactQuery) && compactQuery.length >= 4 && codes.some((code) => code.includes(compactQuery))) {
      return true;
    }
    return terms.every((term) => {
      if (/\d/.test(term)) {
        const year = /^(19|20)\d\d$/.test(term) ? Number(term) : null;
        return (
          text.includes(term) ||
          codes.some((code) => code.includes(compact(term))) ||
          (year != null && years.some((range) => coversYear(range, year)))
        );
      }
      const root = stem(term);
      // Rădăcinile scurte („far”, „arc”) doar la început de cuvânt, altfel prind orice.
      return root.length >= 4 ? text.includes(root) : words.some((word) => word.startsWith(root));
    });
  };
}

function compact(value: string) {
  return fold(value).replace(/[^\p{L}\p{N}]/gu, "");
}

function coversYear(range: SearchEntry["years"][number], year: number) {
  if (range.yearStart == null || year < range.yearStart) return false;
  return range.yearOpenEnded || year <= (range.yearEnd ?? range.yearStart);
}
