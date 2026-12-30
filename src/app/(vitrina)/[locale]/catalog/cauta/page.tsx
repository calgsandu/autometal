import Link from "next/link";
import Image from "next/image";
import { Suspense } from "react";
import { getShowroomData, SEARCH_PAGE, searchPublicProducts, type SearchFacet } from "@/lib/vitrina/queries";
import { brandLogo } from "@/lib/vitrina/images";
import { slugify } from "@/lib/vitrina/slug";
import { getPhotoOf } from "@/lib/vitrina/photos";
import { SearchBox } from "./search-box";
import { BrandGrid } from "../brand-grid";
import { MAIN_TYPES } from "../main-types";
import { PartCell } from "../part-card";
import { SheetFrame } from "../sheet-frame";
import { Strip } from "../strip";
import { TabThumb } from "../tab-thumb";
import type { Metadata } from "next";
import { catalogCopy, catalogHref, localeOf } from "@/lib/vitrina/i18n";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const locale = await localeOf(params);
  const copy = catalogCopy(locale).metadata;
  const suffix = "/cauta";
  return {
    title: copy.searchTitle,
    description: copy.searchDescription,
    alternates: {
      canonical: catalogHref(locale, suffix),
      languages: { ro: catalogHref("ro", suffix), ru: catalogHref("ru", suffix) },
    },
  };
}

/** `?q=a&q=b` vine ca listă; contează prima. */
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim() ?? "";

export default async function SearchPage({
  params,
  searchParams,
}: Params & {
  searchParams: Promise<Record<"q" | "tip" | "marca" | "n" | "toate", string | string[] | undefined>>;
}) {
  const [search, locale] = await Promise.all([searchParams, localeOf(params)]);
  const copy = catalogCopy(locale);
  const query = first(search.q);
  const tip = first(search.tip);
  const marca = first(search.marca);
  const limit = Math.min(Math.max(SEARCH_PAGE, Math.trunc(Number(first(search.n))) || SEARCH_PAGE), 400);
  const { total, hits, types, brands } = await searchPublicProducts(query, locale, { type: tip, brand: marca, limit });
  // Sugestiile apar doar când nu e nimic de arătat: fără căutare sau fără rezultate.
  const showroom = hits.length === 0 ? await getShowroomData(locale) : null;

  const searchHref = (name: string) => `${catalogHref(locale, "/cauta")}?q=${encodeURIComponent(name)}`;
  /** Aceeași căutare cu un singur lucru schimbat. */
  const refine = (key: "tip" | "marca" | "n", value: string) => {
    const next = new URLSearchParams({ q: query, tip, marca, [key]: value });
    for (const [name, chosen] of [...next]) if (!chosen) next.delete(name);
    return `${catalogHref(locale, "/cauta")}?${next}`;
  };
  const thumb = {
    marca: brandLogo,
    tip: (slug: string) => {
      const type = MAIN_TYPES.find((entry) => slugify(entry.type) === slug);
      return type ? `/vitrina/piese/${type.slug}.webp` : null;
    },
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
  const main = MAIN_TYPES.flatMap(({ type: sourceName, slug }) => {
    const type = showroom?.types.find((entry) => entry.sourceName === sourceName);
    return type ? [{ ...type, part: slug }] : [];
  });
  const others = showroom?.types.filter((type) => !main.some((entry) => entry.slug === type.slug)) ?? [];
  const photoOf = await getPhotoOf();
  const cells = hits.map((hit, index) => {
    const image = photoOf(hit);
    return {
      photo: image != null,
      node: (
        <PartCell key={hit.id} locale={locale} part={hit} image={image} meta={`${hit.brand} ${hit.model}`} eager={index < 4} />
      ),
    };
  });

  return (
    <div data-cautare>
      <section className="v-side pb-6 pt-8 md:pb-10 md:pt-16">
        <h1 className="text-lg font-semibold md:text-2xl">{copy.search.title}</h1>
        <div className="mt-3 md:mt-5">
          <Suspense>
            <SearchBox locale={locale} live />
          </Suspense>
        </div>
        <p aria-live="polite" className="mt-3 text-(--c-muted) md:mt-5 md:text-xl">
          {hits.length > 0
            ? copy.search.resultsFor(total, query)
            : query
              ? copy.search.noResultsFor(query)
              : copy.search.description}
        </p>
      </section>

      {hits.length > 0 ? (
        <>
          <div className="grid grid-cols-1 gap-1.5 border-y border-(--c-line-2)! py-1.5 md:gap-2 md:py-3">
            {filter("tip", copy.product.category, types, tip)}
            {filter("marca", copy.picker.brand, brands, marca)}
          </div>
          <section className="v-side pb-14 pt-6 md:pb-32 md:pt-12">
            <SheetFrame
              shown={cells.filter((cell) => cell.photo).map((cell) => cell.node)}
              plain={cells.filter((cell) => !cell.photo).map((cell) => cell.node)}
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

      {showroom ? (
        <>
          <section className="v-side pb-12 pt-4 md:pb-24 md:pt-8">
            <h2 className="v-display v-h3">{copy.search.tryCategory}</h2>
            <ul className="mt-6 grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-4 md:mt-10 md:gap-x-14 md:gap-y-14">
              {main.map((type, index) => (
                <li key={type.slug}>
                  <Link href={searchHref(type.name)} className="group block">
                    <Image
                      src={`/vitrina/piese/${type.part}.webp`}
                      alt=""
                      width={420}
                      height={240}
                      loading={index < 4 ? "eager" : "lazy"}
                      className="v-lift h-20 w-full object-contain object-bottom drop-shadow-[0_8px_7px_rgb(13_23_48/0.22)] md:h-36"
                    />
                    <span className="mt-3 flex items-baseline justify-center gap-2 md:mt-5">
                      <span className="font-semibold tracking-[-0.02em] transition-colors group-hover:text-(--c-accent) md:text-2xl">
                        {type.name}
                      </span>
                      <span className="text-(--c-muted) max-md:text-sm">{type.count}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <details open={search.toate !== undefined} className="group/toate mt-8 md:mt-14">
              <summary className="v-button v-button-quiet v-press group-open/toate:hidden [&::-webkit-details-marker]:hidden">
                {copy.common.allCategories}
              </summary>
              <ul className="columns-2 gap-x-6 sm:columns-3 lg:columns-4 lg:gap-x-14">
                {others.map((type) => (
                  <li key={type.slug}>
                    <Link
                      href={searchHref(type.name)}
                      className="flex min-h-10 items-baseline justify-between gap-3 py-1.5 font-medium transition-colors hover:text-(--c-accent)"
                    >
                      {type.name}
                      <span className="font-normal text-(--c-muted-2)">{type.count}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </details>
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
