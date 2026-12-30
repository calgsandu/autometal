"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { catalogHref, switchCatalogLocale, type CatalogLocale } from "@/lib/vitrina/i18n";

const other = (locale: CatalogLocale) => (locale === "ru" ? "ro" : "ru");

/** Legătura spre cealaltă limbă. Fără `href`, duce la prima pagină: așa arată până pornesc scripturile. */
export function LanguageLink({ locale, href = catalogHref(other(locale)) }: { locale: CatalogLocale; href?: string }) {
  return (
    <a
      href={href}
      hrefLang={other(locale)}
      className="-m-3 p-3 text-sm font-medium text-(--c-muted) transition-colors hover:text-(--c-ink)"
      aria-label={locale === "ru" ? "Переключить на румынский" : "Schimbă în limba rusă"}
    >
      {locale === "ru" ? "RO" : "RU"}
    </a>
  );
}

/** Aceeași pagină, în cealaltă limbă. */
export function LanguageSwitcher({ locale }: { locale: CatalogLocale }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams.size ? `?${searchParams.toString()}` : "";
  return <LanguageLink locale={locale} href={switchCatalogLocale(pathname, search, other(locale))} />;
}
