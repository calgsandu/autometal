import Link from "next/link";
import { catalogCopy, catalogHref, type CatalogLocale } from "@/lib/vitrina/i18n";
import { breadcrumbNode, type Crumb } from "@/lib/vitrina/structured-data";
import { JsonLd } from "./json-ld";

/**
 * Drumul de la catalog până aici. Pagina curentă (ultima treaptă) e deja în titlu,
 * deci pe ecran rămân doar cele dinaintea ei; Google le primește pe toate.
 */
export function Trail({ locale, crumbs }: { locale: CatalogLocale; crumbs: Crumb[] }) {
  const steps = [{ name: catalogCopy(locale).common.catalog, suffix: "" }, ...crumbs.slice(0, -1)];
  return (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-(--c-muted)">
      <JsonLd nodes={[breadcrumbNode(locale, crumbs)]} />
      {steps.map(({ name, suffix }, index) => (
        <span key={suffix} className="flex items-center gap-1.5">
          {index > 0 ? (
            <span aria-hidden className="text-(--c-faint)">
              /
            </span>
          ) : null}
          <Link href={catalogHref(locale, suffix)} className="transition-colors hover:text-(--c-ink)">
            {name}
          </Link>
        </span>
      ))}
    </nav>
  );
}
