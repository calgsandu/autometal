import { STORE } from "@/lib/store";
import { catalogCopy, type CatalogLocale } from "@/lib/vitrina/i18n";
import { capitalize, listTypes, pluralType } from "@/lib/vitrina/type-names";

/**
 * Frazele făcute din datele catalogului: rândul de sub titlu, metadatele, llms.txt.
 * Spun direct ce avem și pentru ce mașină, ca să poată fi citate de Google și de asistenți.
 */

/** Marca „Universal” din baza de date ține piesele care merg la orice mașină. */
export const UNIVERSAL_BRAND = "universal";

type Named = { name: string; slug: string };

/** „Volkswagen Golf 4”; null când piesa merge la orice mașină. */
export function carName(brand: Named, model?: { name: string }) {
  if (brand.slug === UNIVERSAL_BRAND) return null;
  return model ? `${brand.name} ${model.name}` : brand.name;
}

const visit: Record<CatalogLocale, string> = {
  ro: `Magazin în Chișinău, telefon ${STORE.phone}.`,
  ru: `Магазин в Кишинёве, телефон ${STORE.phone}.`,
};

type Stock = {
  /** „Volkswagen Golf 4”; null = piese universale. */
  car: string | null;
  count: number;
  /** Numele categoriilor din baza de date, cele mai mari primele. */
  types: string[];
};

/** „În catalog sunt 32 de piese pentru Volkswagen Golf 4: praguri, arce și aripi.” */
export function stockLead(locale: CatalogLocale, { car, count, types }: Stock) {
  const list = count > 4 ? listTypes(types, locale) : "";
  const parts = catalogCopy(locale).common.parts(count);
  if (!car) {
    const all = listTypes(types, locale);
    return locale === "ru" ? `Подходят к любой машине: ${all}.` : `Se potrivesc la orice mașină: ${all}.`;
  }
  const lead =
    locale === "ru"
      ? `В каталоге ${parts} для ${car}`
      : `În catalog ${count === 1 ? "e" : "sunt"} ${parts} pentru ${car}`;
  return `${lead}${list ? `: ${list}` : ""}.`;
}

export function brandMeta(locale: CatalogLocale, stock: Stock) {
  const { car } = stock;
  const title =
    locale === "ru"
      ? car
        ? `Кузовные детали ${car} в Кишинёве — Autometal`
        : "Универсальные автотовары в Кишинёве — Autometal"
      : car
        ? `Piese de caroserie ${car} în Chișinău — Autometal`
        : "Piese auto universale în Chișinău — Autometal";
  return { title, description: `${stockLead(locale, stock)} ${visit[locale]}` };
}

/** În titlurile și descrierile pentru Google anii rămân scriși ca până acum: „1995 – 2006”. */
const metaYears = (years?: string | null) => years?.replace("-", " – ");

export function modelMeta(locale: CatalogLocale, stock: Stock & { car: string; years: string | null }) {
  const car = [stock.car, metaYears(stock.years)].filter(Boolean).join(", ");
  return {
    title: locale === "ru" ? `Кузовные детали ${car} — Autometal` : `Piese de caroserie ${car} — Autometal`,
    description: `${stockLead(locale, { ...stock, car })} ${visit[locale]}`,
  };
}

/** „Praguri”; o categorie fără plural rămâne cu numele din catalog. */
export function typeTitle(locale: CatalogLocale, type: { name: string; sourceName: string }) {
  return capitalize(pluralType(type.sourceName, locale) ?? type.name);
}

/** „Avem praguri pentru Mercedes-Benz, Volkswagen, Ford, Opel și alte mărci.” */
export function typeLead(locale: CatalogLocale, sourceName: string, brands: Named[]) {
  const cars = brands.flatMap((brand) => carName(brand) ?? []);
  const names = cars.length > 0 ? cars.slice(0, 4) : [locale === "ru" ? "любой машины" : "orice mașină"];
  const more = cars.length > names.length;
  const list = new Intl.ListFormat(locale, { type: "conjunction" }).format(
    more ? [...names, locale === "ru" ? "других марок" : "alte mărci"] : names,
  );
  const what = pluralType(sourceName, locale) ?? (locale === "ru" ? "детали" : "piese");
  return locale === "ru" ? `Есть ${what} для ${list}.` : `Avem ${what} pentru ${list}.`;
}

export function typeMeta(
  locale: CatalogLocale,
  type: { name: string; sourceName: string },
  brands: Named[],
) {
  const name = typeTitle(locale, type);
  return {
    title: locale === "ru" ? `${name} для авто в Кишинёве — Autometal` : `${name} auto în Chișinău — Autometal`,
    description: `${typeLead(locale, type.sourceName, brands)} ${visit[locale]}`,
  };
}

/** „Praguri Volkswagen Golf 4”: piesele dintr-o categorie, pentru o marcă sau un model. */
export function carTypeMeta(
  locale: CatalogLocale,
  { type, car, years, count }: { type: string; car: string; years?: string | null; count: number },
) {
  const name = `${type} ${[car, metaYears(years)].filter(Boolean).join(", ")}`;
  const parts = catalogCopy(locale).common.parts(count);
  return {
    title: `${name} — Autometal`,
    description: `${name}. ${locale === "ru" ? `В каталоге ${parts}` : `În catalog ${count === 1 ? "e" : "sunt"} ${parts}`}. ${visit[locale]}`,
  };
}

/** Numele piesei cu mașina ei: „Prag stânga, Volkswagen Golf 4”. */
export function partName(part: PartWords) {
  return part.car ? `${part.description}, ${part.car}` : part.description;
}

type PartWords = {
  description: string;
  /** null = piesă universală. */
  car: string | null;
  years: string | null;
  code: string | null;
  price: string | null;
};

export function partMeta(locale: CatalogLocale, part: PartWords) {
  const { product } = catalogCopy(locale);
  const facts = [
    [partName(part), metaYears(part.years)].filter(Boolean).join(", "),
    part.code ? `${product.code} ${part.code}` : null,
    part.price,
    part.price ? null : product.askPrice,
  ].filter(Boolean);
  return {
    title: `${partName(part)} — Autometal`,
    description: `${facts.map((fact) => fact!.replace(/\.$/, "")).join(". ")}. ${visit[locale]}`,
  };
}
