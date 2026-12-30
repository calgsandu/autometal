import { Fragment } from "react";
import Link from "next/link";
import { catalogCopy, catalogHref, type CatalogLocale } from "@/lib/vitrina/i18n";
import { breadcrumbNode, type Crumb } from "@/lib/vitrina/structured-data";
import { JsonLd } from "./json-ld";

/**
 * Drumul până aici. Pagina curentă (ultima treaptă) e deja în titlu, iar la catalog
 * duce sigla, deci pe ecran rămân doar treptele dintre ele; Google le primește pe toate.
 */
export function Trail({ locale, crumbs, className = "" }: { locale: CatalogLocale; crumbs: Crumb[]; className?: string }) {
  const data = <JsonLd nodes={[breadcrumbNode(locale, crumbs)]} />;
  if (crumbs.length < 2) return data;
  return (
    <nav
      aria-label={catalogCopy(locale).nav.trail}
      className={`flex flex-wrap items-center gap-x-1.5 gap-y-1 text-(--c-muted) ${className}`}
    >
      {data}
      {crumbs.slice(0, -1).map(({ name, suffix }, index) => (
        <Fragment key={suffix}>
          {index > 0 ? (
            <span aria-hidden className="text-(--c-faint)">
              /
            </span>
          ) : null}
          <Link href={catalogHref(locale, suffix)} className="v-link hover:text-(--c-accent)">
            {name}
          </Link>
        </Fragment>
      ))}
    </nav>
  );
}
