import Link from "next/link";
import { catalogHref, type CatalogLocale } from "@/lib/vitrina/i18n";
import { breadcrumbNode, type Crumb } from "@/lib/vitrina/structured-data";
import { JsonLd } from "./json-ld";

/**
 * Drumul până aici. Pagina curentă (ultima treaptă) e deja în titlu, iar la catalog
 * duce sigla, deci pe ecran rămân doar treptele dintre ele; Google le primește pe toate.
 */
export function Trail({ locale, crumbs }: { locale: CatalogLocale; crumbs: Crumb[] }) {
  const data = <JsonLd nodes={[breadcrumbNode(locale, crumbs)]} />;
  if (crumbs.length < 2) return data;
  return (
    <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap items-center gap-1.5 text-(--c-muted) md:mb-3">
      {data}
      {crumbs.slice(0, -1).map(({ name, suffix }, index) => (
        <span key={suffix} className="flex items-center gap-1.5">
          {index > 0 ? (
            <span aria-hidden className="text-(--c-faint)">
              /
            </span>
          ) : null}
          <Link href={catalogHref(locale, suffix)} className="-my-1.5 py-1.5 transition-colors hover:text-(--c-ink)">
            {name}
          </Link>
        </span>
      ))}
    </nav>
  );
}
