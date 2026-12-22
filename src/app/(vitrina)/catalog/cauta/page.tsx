import Link from "next/link";
import { Suspense } from "react";
import { getShowroomData, searchPublicProducts } from "@/lib/vitrina/queries";
import { SearchBox } from "./search-box";
import { BrandGrid } from "../brand-grid";
import { PartList } from "../part-card";
import { Strip } from "../strip";
import type { Metadata } from "next";
import { catalogCopy, catalogHref } from "@/lib/vitrina/i18n";
import { getRequestCatalogLocale } from "@/lib/vitrina/request-locale";
import { carName, typeTitle } from "@/lib/vitrina/phrases";
import { pageMetadata } from "@/lib/vitrina/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}): Promise<Metadata> {
  const [{ q }, locale] = await Promise.all([searchParams, getRequestCatalogLocale()]);
  const copy = catalogCopy(locale).metadata;
  return pageMetadata({
    locale,
    suffix: "/cauta",
    title: copy.searchTitle,
    description: copy.searchDescription,
    index: !q,
  });
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const [{ q }, locale] = await Promise.all([
    searchParams,
    getRequestCatalogLocale(),
  ]);
  const copy = catalogCopy(locale);
  const query = q?.trim() ?? "";
  const hits = query ? await searchPublicProducts(query, locale) : [];
  // Sugestiile apar doar când nu e nimic de arătat: fără căutare sau fără rezultate.
  const showroom = hits.length === 0 ? await getShowroomData(locale) : null;

  // Cine caută după cod vrea să vadă codul; altfel ajunge mașina.
  const bare = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");
  const code = bare(query);
  const noteOf = (hit: (typeof hits)[number]) => {
    const car = carName({ name: hit.brand, slug: hit.brandSlug }, { name: hit.model });
    const byCode = hit.code && code && bare(hit.code).includes(code);
    return [byCode ? hit.code : null, car].filter(Boolean).join(", ");
  };

  return (
    <section className="mx-auto max-w-7xl px-5 pb-14 pt-22 sm:px-8 md:pb-28 md:pt-32">
      <h1 className="v-display text-[clamp(2.1rem,5.6vw,4.75rem)] leading-none">{copy.search.title}</h1>
      <div className="mt-5 max-w-3xl md:mt-8">
        <Suspense>
          <SearchBox key={query} locale={locale} />
        </Suspense>
      </div>

      {query && hits.length === 0 ? (
        <p className="mt-6 text-lg text-(--c-muted)" aria-live="polite">
          {copy.search.noResultsFor(query)}
        </p>
      ) : null}

      {hits.length > 0 ? (
        <div className="mt-7 md:mt-12">
          <PartList locale={locale} parts={hits.map((hit) => ({ part: hit, note: noteOf(hit) }))} />
        </div>
      ) : null}

      {showroom ? (
        <>
          <Strip
            locale={locale}
            label={copy.search.tryCategory}
            className="-mx-5 mt-4 sm:-mx-8 md:mt-5"
            listClassName="gap-2 px-5 sm:px-8"
          >
            {showroom.types.slice(0, 12).map((type) => (
              <li key={type.slug} className="shrink-0">
                <Link href={catalogHref(locale, `/categorii/${type.slug}`)} className="v-chip">
                  {typeTitle(locale, type)}
                </Link>
              </li>
            ))}
            <li className="shrink-0">
              <Link href={catalogHref(locale, "/categorii")} className="v-chip v-chip-dark">
                {copy.common.allCategories}
              </Link>
            </li>
          </Strip>
          <h2 className="v-display mt-10 text-[1.75rem] leading-none md:mt-20 md:text-5xl">{copy.search.tryBrand}</h2>
          <div className="mt-5 md:mt-10">
            <BrandGrid
              brands={showroom.brands.map((brand) => ({ ...brand, href: catalogHref(locale, `/${brand.slug}`) }))}
            />
          </div>
        </>
      ) : null}
    </section>
  );
}
