import { COMPANY } from "@/lib/company";
import { STORE } from "@/lib/store";
import { SITE_URL, absoluteUrl } from "@/lib/site-url";
import { catalogCopy, catalogHref, type CatalogLocale } from "@/lib/vitrina/i18n";

/**
 * Date structurate schema.org. Regula: doar ce se vede și pe pagină și ce știm
 * sigur. Fără note, recenzii sau program inventate.
 */
type Node = Record<string, unknown>;

const STORE_ID = `${SITE_URL}/#magazin`;
const WEBSITE_ID = `${SITE_URL}/#site`;

const DAYS = {
  Mo: "Monday",
  Tu: "Tuesday",
  We: "Wednesday",
  Th: "Thursday",
  Fr: "Friday",
  Sa: "Saturday",
  Su: "Sunday",
} as const;

export function storeNode(locale: CatalogLocale): Node {
  const copy = catalogCopy(locale);
  return {
    "@type": "AutoPartsStore",
    "@id": STORE_ID,
    name: "Autometal",
    legalName: COMPANY.legalName,
    description: copy.metadata.description,
    url: absoluteUrl(catalogHref(locale)),
    logo: absoluteUrl("/logo.png"),
    image: absoluteUrl("/vitrina/raft.webp"),
    telephone: STORE.phoneHref.replace("tel:", ""),
    ...(STORE.email ? { email: STORE.email } : {}),
    taxID: COMPANY.idno,
    vatID: COMPANY.vatCode,
    address: {
      "@type": "PostalAddress",
      streetAddress: copy.shop.address.replace(/\u00a0/g, " "),
      addressLocality: copy.shop.city,
      addressCountry: "MD",
    },
    hasMap: STORE.mapsUrl,
    sameAs: STORE.social.map(({ url }) => url),
    areaServed: { "@type": "Country", name: "Moldova" },
    ...(STORE.hours.length > 0
      ? {
          openingHoursSpecification: STORE.hours.map((row) => ({
            "@type": "OpeningHoursSpecification",
            dayOfWeek: row.days.map((day) => DAYS[day]),
            opens: row.opens,
            closes: row.closes,
          })),
        }
      : {}),
  };
}

export function websiteNode(locale: CatalogLocale): Node {
  return {
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    name: "Autometal",
    url: absoluteUrl(catalogHref(locale)),
    inLanguage: ["ro", "ru"],
    publisher: { "@id": STORE_ID },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${absoluteUrl(catalogHref(locale, "/cauta"))}?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

export type Crumb = { name: string; suffix: string };

/** Drumul până la pagină; prima treaptă e mereu catalogul. */
export function breadcrumbNode(locale: CatalogLocale, crumbs: Crumb[]): Node {
  const trail = [{ name: catalogCopy(locale).common.catalog, suffix: "" }, ...crumbs];
  return {
    "@type": "BreadcrumbList",
    itemListElement: trail.map(({ name, suffix }, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name,
      item: absoluteUrl(catalogHref(locale, suffix)),
    })),
  };
}

/** O pagină cu listă: modelele unei mărci, piesele unui model, categoriile. */
export function collectionNode({
  locale,
  suffix,
  name,
  description,
  items,
}: {
  locale: CatalogLocale;
  suffix: string;
  name: string;
  description: string;
  items: { name: string; suffix: string }[];
}): Node {
  return {
    "@type": "CollectionPage",
    name,
    description,
    url: absoluteUrl(catalogHref(locale, suffix)),
    inLanguage: locale,
    isPartOf: { "@id": WEBSITE_ID },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: items.length,
      // Primele 50 ajung: restul se găsesc în pagină și în sitemap.
      itemListElement: items.slice(0, 50).map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: item.name,
        url: absoluteUrl(catalogHref(locale, item.suffix)),
      })),
    },
  };
}

/**
 * Pagina unei piese. `Product` apare doar cu preț: fără ofertă, Google îl
 * raportează ca eroare în Search Console la fiecare piesă din catalog.
 */
export function partNodes({
  locale,
  suffix,
  name,
  description,
  category,
  code,
  image,
  priceLei,
}: {
  locale: CatalogLocale;
  suffix: string;
  name: string;
  description: string;
  category: string;
  code: string | null;
  image: string | null;
  priceLei: number | null;
}): Node[] {
  const url = absoluteUrl(catalogHref(locale, suffix));
  const picture = image ? absoluteUrl(image) : null;
  const page: Node = {
    "@type": "ItemPage",
    name,
    description,
    url,
    inLanguage: locale,
    isPartOf: { "@id": WEBSITE_ID },
    ...(picture ? { primaryImageOfPage: { "@type": "ImageObject", url: picture } } : {}),
  };
  if (priceLei == null) return [page];
  return [
    page,
    {
      "@type": "Product",
      name,
      description,
      category,
      url,
      ...(code ? { sku: code } : {}),
      ...(picture ? { image: picture } : {}),
      offers: {
        "@type": "Offer",
        url,
        price: priceLei,
        priceCurrency: "MDL",
        itemCondition: "https://schema.org/NewCondition",
        seller: { "@id": STORE_ID },
      },
    },
  ];
}

export function faqNode(items: { question: string; answer: string }[]): Node {
  return {
    "@type": "FAQPage",
    mainEntity: items.map(({ question, answer }) => ({
      "@type": "Question",
      name: question,
      acceptedAnswer: { "@type": "Answer", text: answer },
    })),
  };
}

/** `<` scăpat: denumirile vin din baza de date. */
export function jsonLd(nodes: Node[]) {
  return JSON.stringify({ "@context": "https://schema.org", "@graph": nodes }).replace(/</g, "\\u003c");
}
