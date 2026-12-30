import Link from "next/link";
import type { CatalogLocale } from "@/lib/vitrina/i18n";
import { breadcrumbNode, type Crumb } from "@/lib/vitrina/structured-data";
import { JsonLd } from "./json-ld";
import { breakable, Name } from "./name";
import { Trail } from "./trail";

type NamedLink = { name: string; href: string };

/**
 * Titlul paginilor din catalog. Marca, modelul și categoria se scriu o singură dată, aici,
 * și tot pe ele apeși ca să te întorci; unde lipsesc, deasupra titlului stă drumul până la pagină.
 */
export function PageHead({
  locale,
  crumbs,
  brand,
  title,
  titleHref,
  car,
}: {
  locale: CatalogLocale;
  crumbs: Crumb[];
  /** Marca, înaintea modelului: „Volkswagen” + „Golf 4”. */
  brand?: NamedLink | null;
  title: string;
  /** Categoria, la toate mașinile, când pagina e doar pentru una dintre ele. */
  titleHref?: string;
  /** Mașina, când titlul e o categorie: „Praguri” + „Volkswagen Golf 4”. */
  car?: NamedLink | null;
}) {
  const link = "transition-colors hover:text-(--c-accent)";
  return (
    <>
      {brand || car ? <JsonLd nodes={[breadcrumbNode(locale, crumbs)]} /> : <Trail locale={locale} crumbs={crumbs} />}
      <h1 className="v-display v-h1 mt-1 text-pretty wrap-anywhere md:mt-2">
        {brand ? (
          <>
            <Link href={brand.href} className={link}>
              <Name>{brand.name}</Name>
            </Link>{" "}
          </>
        ) : null}
        {titleHref ? (
          <Link href={titleHref} className={link}>
            {breakable(title)}
          </Link>
        ) : (
          breakable(title)
        )}
        {car ? (
          <>
            {" "}
            <Link
              href={car.href}
              className="v-link mt-[0.28em] block w-fit text-[0.46em] leading-tight tracking-[-0.026em] text-(--c-accent) hover:text-(--c-accent-hover)"
            >
              {car.name}
            </Link>
          </>
        ) : null}
      </h1>
    </>
  );
}
