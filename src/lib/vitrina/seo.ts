import type { Metadata } from "next";
import { catalogHref, type CatalogLocale } from "@/lib/vitrina/i18n";

const OG_LOCALE: Record<CatalogLocale, string> = { ro: "ro_MD", ru: "ru_MD" };

/** Cardul de link al site-ului, pentru paginile fără poză proprie. */
const DEFAULT_IMAGE = { url: "/opengraph-image", width: 1200, height: 630 };

/** O categorie cu mai puține piese e prea subțire pentru Google; pentru client rămâne. */
export const TYPE_INDEX_FROM = 5;

/** Cât se parcurge ușor cu privirea. Peste atât, întâi alegi categoria sau marca. */
export const LIST_LIMIT = 24;

/** Un model cu multe piese are câte o pagină pentru fiecare categorie: „Praguri Volkswagen Golf 4”. */
export function hasTypePages(productCount: number, typeCount: number) {
  return productCount > LIST_LIMIT && typeCount > 1;
}

/**
 * Un model, doar cu piesele unei categorii. Stă în cale, nu în `?tip=`: paginile sunt
 * gata făcute, iar pentru cache-ul Netlify adresele cu și fără `?tip=` sunt aceeași pagină.
 */
export function modelTypeSuffix(modelSuffix: string, typeSlug: string) {
  return `${modelSuffix}/${typeSlug}`;
}

/** În locul categoriei din cale: toate piesele modelului, într-o singură listă. */
export const ALL_PARTS_SLUG = "toate";

/** O categorie, doar pentru mașinile unei mărci. */
export function typeBrandSuffix(typeSlug: string, brandSlug: string) {
  return `/categorii/${typeSlug}/${brandSlug}`;
}

/** Aceeași pagină în ambele limbi; `x-default` e româna, limba celor mai mulți clienți. */
export function languageAlternates(suffix: string) {
  return {
    ro: catalogHref("ro", suffix),
    ru: catalogHref("ru", suffix),
    "x-default": catalogHref("ro", suffix),
  };
}

/** Metadatele unei pagini din vitrină. `openGraph` nu se moștenește pe bucăți, deci se scrie întreg. */
export function pageMetadata({
  locale,
  suffix = "",
  title,
  description,
  image,
  index = true,
}: {
  locale: CatalogLocale;
  suffix?: string;
  title: string;
  description: string;
  image?: string | null;
  index?: boolean;
}): Metadata {
  const url = catalogHref(locale, suffix);
  const images = [image ? { url: image, alt: title } : { ...DEFAULT_IMAGE, alt: title }];
  return {
    title,
    description,
    alternates: { canonical: url, languages: languageAlternates(suffix) },
    // Căutările nu intră în Google, dar linkurile din ele se urmează.
    ...(index ? {} : { robots: { index: false, follow: true } }),
    openGraph: {
      type: "website",
      siteName: "Autometal",
      locale: OG_LOCALE[locale],
      alternateLocale: [OG_LOCALE[locale === "ro" ? "ru" : "ro"]],
      url,
      title,
      description,
      images,
    },
    twitter: { card: "summary_large_image", title, description, images },
  };
}
