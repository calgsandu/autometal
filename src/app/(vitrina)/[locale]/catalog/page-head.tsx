import type { ReactNode } from "react";
import Link from "next/link";
import type { CatalogLocale } from "@/lib/vitrina/i18n";
import { breadcrumbNode, type Crumb } from "@/lib/vitrina/structured-data";
import { JsonLd } from "./json-ld";
import { Trail } from "./trail";

type NamedLink = { name: string; href: string };

/**
 * Capul paginilor din catalog: numele în stânga, poza în dreapta. Marca și modelul
 * se scriu o singură dată, în titlu, și tot pe ele apeși ca să te întorci.
 */
export function PageHead({
  locale,
  crumbs,
  brand,
  title,
  car,
  note,
  action,
  picture,
}: {
  locale: CatalogLocale;
  crumbs: Crumb[];
  /** Marca, deasupra modelului: „Volkswagen” + „Golf IV”. */
  brand?: NamedLink | null;
  title: string;
  /** Mașina, când titlul e o categorie: „Praguri” + „Volkswagen Golf IV”. */
  car?: NamedLink | null;
  /** Rândul mic: anii de fabricație. */
  note?: string | null;
  /** Butonul de sub nume. */
  action?: ReactNode;
  picture?: ReactNode;
}) {
  const link = "transition-colors hover:text-(--c-accent)";
  return (
    <section className="bg-white">
      <div className="mx-auto grid max-w-7xl grid-cols-[1.15fr_1fr] items-center gap-4 px-5 pb-6 pt-20 sm:px-8 md:gap-10 md:pb-12 md:pt-28">
        <div className={picture ? undefined : "col-span-full"}>
          {brand || car ? (
            <JsonLd nodes={[breadcrumbNode(locale, crumbs)]} />
          ) : (
            <Trail locale={locale} crumbs={crumbs} />
          )}
          <h1 className="v-display text-[clamp(1.95rem,5.6vw,5rem)] leading-[0.98]">
            {brand ? (
              <Link href={brand.href} className={`-mt-2 block pb-1 pt-2 text-[0.6em] leading-[1.05] md:pb-2 ${link}`}>
                {`${brand.name} `}
              </Link>
            ) : null}
            {title}
            {car ? (
              <Link href={car.href} className={`-mb-2 block pb-2 pt-1 text-[0.6em] leading-[1.05] md:pt-2 ${link}`}>
                {` ${car.name}`}
              </Link>
            ) : null}
          </h1>
          {note ? <p className="mt-2.5 text-lg text-(--c-muted) md:mt-3 md:text-xl">{note}</p> : null}
          {action ? <div className="mt-4 flex md:mt-7">{action}</div> : null}
        </div>
        {picture}
      </div>
    </section>
  );
}
