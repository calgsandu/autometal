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
        <Strip locale={locale} listClassName="gap-6">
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
                <span className="font-normal tabular-nums text-white/65">{count}</span>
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
    <>
      <section className="v-blue v-studio text-white">
        <div className={`mx-auto max-w-7xl px-5 pt-20 sm:px-8 md:pt-32 ${hits.length > 0 ? "pb-6 md:pb-10" : "pb-9 md:pb-16"}`}>
          {/* Cu rezultate pe ecran, titlul se strânge: întâi piesele. */}
          <h1 className={`v-display leading-none ${hits.length > 0 ? "text-[clamp(1.75rem,3.4vw,2.75rem)]" : "text-[clamp(2.4rem,7vw,6rem)]"}`}>
            {copy.search.title}
          </h1>
          <div className="mt-4 max-w-4xl text-(--c-ink) md:mt-6">
            <Suspense>
              <SearchBox locale={locale} live />
            </Suspense>
          </div>
          <p aria-live="polite" className="mt-3 text-lg text-white/85 md:mt-4 md:text-xl">
            {hits.length > 0
              ? copy.search.resultsFor(total, query)
              : query
                ? copy.search.noResultsFor(query)
                : copy.search.description}
          </p>
        </div>
      </section>

      {hits.length > 0 ? (
        <>
          <div className="v-blue divide-y divide-white/12! bg-(--c-deep) text-white">
            {[filter("tip", copy.product.category, types, tip), filter("marca", copy.picker.brand, brands, marca)].map((row, index) =>
              row ? (
                <div key={index} className="border-white/12!">
                  <div className="mx-auto max-w-7xl px-5 sm:px-8">{row}</div>
                </div>
              ) : null,
            )}
          </div>
          <section className="mx-auto max-w-7xl px-5 pb-14 pt-5 sm:px-8 md:pb-28 md:pt-10">
            <SheetFrame
              shown={cells.filter((cell) => cell.photo).map((cell) => cell.node)}
              plain={cells.filter((cell) => !cell.photo).map((cell) => cell.node)}
            />
            {total > hits.length ? (
              <Link
                href={refine("n", String(limit + SEARCH_PAGE))}
                replace
                scroll={false}
                prefetch={false}
                className="v-press mx-auto mt-6 block w-fit rounded-lg bg-(--c-accent) px-6 py-3.5 text-lg font-semibold text-white hover:bg-(--c-accent-hover) md:mt-10"
              >
                {copy.search.more(Math.min(SEARCH_PAGE, total - hits.length))}
              </Link>
            ) : null}
          </section>
        </>
      ) : null}

      {showroom ? (
        <>
          <section className="v-steel text-white">
            <div aria-hidden className="v-rib" />
            <div className="mx-auto max-w-7xl px-5 pb-10 pt-8 sm:px-8 md:pb-20 md:pt-16">
              <h2 className="v-display text-3xl leading-none md:text-5xl">{copy.search.tryCategory}</h2>
              <ul className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4 md:mt-9 md:gap-3">
                {main.map((type) => (
                  <li key={type.slug}>
                    <Link
                      href={searchHref(type.name)}
                      className="v-press group flex h-full flex-col justify-end overflow-hidden rounded-lg bg-white/7 px-4 pb-3.5 pt-4 transition-colors hover:bg-(--c-accent) md:px-6 md:pb-5 md:pt-7"
                    >
                      <Image
                        src={`/vitrina/piese/${type.part}.webp`}
                        alt=""
                        width={420}
                        height={240}
                        className="v-lift h-20 w-full object-contain drop-shadow-[0_14px_14px_rgba(0,0,0,0.5)] md:h-32"
                      />
                      <span className="mt-3 flex items-baseline justify-between gap-3 md:mt-5">
                        <span className="v-display text-xl leading-none md:text-3xl">{type.name}</span>
                        <span className="tabular-nums text-white/70 max-md:text-sm">{type.count}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <details open={search.toate !== undefined} className="group/toate mt-3 md:mt-4">
                <summary className="v-press inline-block cursor-pointer rounded-lg bg-white/12 px-4 py-2.5 font-semibold hover:bg-white/20 group-open/toate:hidden md:px-5 md:py-3 md:text-lg [&::-webkit-details-marker]:hidden">
                  {copy.common.allCategories}
                </summary>
                <div className="flex flex-wrap gap-2 text-(--c-ink)">
                  {others.map((type) => (
                    <Link key={type.slug} href={searchHref(type.name)} className="v-chip v-press">
                      {type.name}
                    </Link>
                  ))}
                </div>
              </details>
            </div>
            <div aria-hidden className="v-rib" />
          </section>
          <section className="mx-auto max-w-7xl px-5 pb-14 pt-9 sm:px-8 md:pb-28 md:pt-16">
            <h2 className="v-display text-3xl leading-none md:text-5xl">{copy.search.tryBrand}</h2>
            <div className="mt-5 md:mt-9">
              <BrandGrid locale={locale} />
            </div>
          </section>
        </>
      ) : null}
    </>
  );
}
