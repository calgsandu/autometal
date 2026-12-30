import Link from "next/link";
import { Suspense } from "react";
import { getShowroomData, SEARCH_PAGE, searchPublicProducts, type SearchFacet } from "@/lib/vitrina/queries";
import { brandLogo } from "@/lib/vitrina/images";
import { slugify } from "@/lib/vitrina/slug";
import { getPhotoOf } from "@/lib/vitrina/photos";
import { carName, typeTitle } from "@/lib/vitrina/phrases";
import { pageMetadata } from "@/lib/vitrina/seo";
import { SearchBox } from "./search-box";
import { BrandGrid } from "../brand-grid";
import { MAIN_TYPES, typeCutout } from "../main-types";
import { PartSheet } from "../part-card";
import { Strip } from "../strip";
import { TabThumb } from "../tab-thumb";
import { Tile, type TypeItem } from "../tile";
import type { Metadata } from "next";
import { catalogCopy, catalogHref, localeOf } from "@/lib/vitrina/i18n";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<"q" | "tip" | "marca" | "n", string | string[] | undefined>>;
};

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [{ q }, locale] = await Promise.all([searchParams, localeOf(params)]);
  const copy = catalogCopy(locale).metadata;
  return pageMetadata({
    locale,
    suffix: "/cauta",
    title: copy.searchTitle,
    description: copy.searchDescription,
    index: !q,
  });
}

/** `?q=a&q=b` vine ca listă; contează prima. */
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim() ?? "";

export default async function SearchPage({ params, searchParams }: Props) {
  const [search, locale] = await Promise.all([searchParams, localeOf(params)]);
  const copy = catalogCopy(locale);
  const query = first(search.q);
  const tip = first(search.tip);
  const marca = first(search.marca);
  const limit = Math.min(Math.max(SEARCH_PAGE, Math.trunc(Number(first(search.n))) || SEARCH_PAGE), 400);
  const { total, hits, types, brands } = await searchPublicProducts(query, locale, { type: tip, brand: marca, limit });
  // Sugestiile apar doar când nu e nimic de arătat: fără căutare sau fără rezultate.
  const showroom = hits.length === 0 ? await getShowroomData(locale) : null;

  /** Aceeași căutare cu un singur lucru schimbat. */
  const refine = (key: "tip" | "marca" | "n", value: string) => {
    const next = new URLSearchParams({ q: query, tip, marca, [key]: value });
    for (const [name, chosen] of [...next]) if (!chosen) next.delete(name);
    return `${catalogHref(locale, "/cauta")}?${next}`;
  };
  const thumb = {
    marca: brandLogo,
    tip: (slug: string) => typeCutout(MAIN_TYPES.find((entry) => slugify(entry.type) === slug)?.type ?? ""),
  };
  const filter = (key: "tip" | "marca", label: string, options: SearchFacet[], chosen: string) =>
    // Cu o singură valoare, filtrul n-are ce restrânge.
    options.length > 1 || chosen ? (
      <nav aria-label={label}>
        <Strip locale={locale} listClassName="gap-7 px-(--side) md:gap-9">
          <li className="shrink-0">
            <Link href={refine(key, "")} replace scroll={false} prefetch={false} aria-current={chosen ? undefined : "true"} className="v-tab">
              {copy.common.all}
            </Link>
          </li>
          {options.map(({ slug, name, count }) => (
            <li key={slug} className="shrink-0">
              <Link
                href={refine(key, slug)}
                replace
                scroll={false}
                prefetch={false}
                aria-current={chosen === slug ? "true" : undefined}
                className="v-tab"
              >
                <TabThumb src={thumb[key](slug)} />
                {name}
                <span className="font-normal text-(--c-muted-2)">{count}</span>
              </Link>
            </li>
          ))}
        </Strip>
      </nav>
    ) : null;
  const main = showroom?.types
    .flatMap((type): TypeItem[] => {
      const cut = typeCutout(type.sourceName);
      return cut
        ? [{ slug: type.slug, href: catalogHref(locale, `/categorii/${type.slug}`), name: typeTitle(locale, type), count: type.count, cut, photo: null }]
        : [];
    })
    .slice(0, 10);
  const photoOf = await getPhotoOf();

  return (
    <div data-cautare>
      {/* Ce cauți se scrie pe perete, ca titlurile paginilor de citit. */}
      <div className="pt-3 md:pt-6">
        <section className="v-painted v-wall-fresh v-blue [--floor:1.4rem] md:[--floor:2.2rem]">
          <div className="v-side pb-[calc(var(--floor)+1.3rem)] pt-6 md:pb-[calc(var(--floor)+2.4rem)] md:pt-12">
            <h1 className="text-lg font-semibold md:text-2xl">{copy.search.title}</h1>
            <div className="mt-2 md:mt-4">
              <Suspense>
                <SearchBox locale={locale} />
              </Suspense>
            </div>
            <p aria-live="polite" className="mt-3 empty:hidden md:mt-5 md:text-xl">
              {hits.length > 0 ? copy.search.resultsFor(total, query) : query ? copy.search.noResultsFor(query) : null}
            </p>
          </div>
        </section>
      </div>

      {hits.length > 0 ? (
        <>
          <div className="grid grid-cols-1 gap-1.5 border-b border-(--c-line-2)! py-1.5 md:gap-2 md:py-3">
            {filter("tip", copy.product.category, types, tip)}
            {filter("marca", copy.picker.brand, brands, marca)}
          </div>
          <section className="v-side pb-14 pt-6 md:pb-32 md:pt-12">
            <PartSheet
              locale={locale}
              parts={hits.map((hit) => ({
                ...hit,
                image: photoOf(hit),
                meta: carName({ name: hit.brand, slug: hit.brandSlug }, { name: hit.model }),
              }))}
              eager={4}
            />
            {total > hits.length ? (
              <p className="mt-8 text-center md:mt-14">
                <Link
                  href={refine("n", String(limit + SEARCH_PAGE))}
                  replace
                  scroll={false}
                  prefetch={false}
                  className="v-button v-button-quiet v-press md:text-lg"
                >
                  {copy.search.more(Math.min(SEARCH_PAGE, total - hits.length))}
                </Link>
              </p>
            ) : null}
          </section>
        </>
      ) : null}

      {main ? (
        <>
          <section className="pb-12 pt-4 md:pb-24 md:pt-8">
            <h2 className="v-display v-h3 v-side">{copy.search.tryCategory}</h2>
            <ul className="v-side v-lot mt-4 grid grid-cols-3 gap-x-3 gap-y-6 [--loc:0.75rem] sm:grid-cols-5 md:mt-7 md:gap-x-8 md:gap-y-12 md:[--loc:2rem]">
              {main.map((item, index) => (
                // Pe telefon, trei rânduri întregi.
                <li key={item.slug} className={index > 8 ? "max-sm:hidden" : undefined}>
                  <Tile item={item} sizes="(min-width: 640px) 18vw, 32vw" eager={index < 5} />
                </li>
              ))}
            </ul>
            <p className="v-side relative mt-7 md:mt-12">
              <Link href={catalogHref(locale, "/categorii")} className="v-button v-button-quiet v-press">
                {copy.common.allCategories}
              </Link>
            </p>
          </section>
          <section className="v-side pb-14 md:pb-28">
            <h2 className="v-display v-h3">{copy.search.tryBrand}</h2>
            <div className="mt-4 md:mt-8">
              <BrandGrid locale={locale} />
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
