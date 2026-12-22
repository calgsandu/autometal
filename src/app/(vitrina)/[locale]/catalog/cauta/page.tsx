import Link from "next/link";
import Image from "next/image";
import { Suspense } from "react";
import { getShowroomData, searchPublicProducts } from "@/lib/vitrina/queries";
import { brandLogo } from "@/lib/vitrina/images";
import { SearchBox } from "./search-box";
import { PartCard } from "../part-card";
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

export default async function SearchPage({
  params,
  searchParams,
}: Params & {
  searchParams: Promise<{ q?: string; toate?: string }>;
}) {
  const [{ q, toate }, locale] = await Promise.all([
    searchParams,
    localeOf(params),
  ]);
  const copy = catalogCopy(locale);
  const query = q?.trim() ?? "";
  const hits = query ? await searchPublicProducts(query, locale) : [];
  // Sugestiile apar doar când nu e nimic de arătat: fără căutare sau fără rezultate.
  const showroom = hits.length === 0 ? await getShowroomData(locale) : null;

  const chip = (type: { name: string; slug: string }) => (
    <Link key={type.slug} href={`${catalogHref(locale, "/cauta")}?q=${encodeURIComponent(type.name)}`} className="v-chip">
      {type.name}
    </Link>
  );

  return (
    <section className="mx-auto max-w-7xl px-5 pb-14 pt-20 sm:px-8 md:pb-24 md:pt-32">
      <div className="max-w-3xl">
        <h1 className="v-display text-[clamp(2.2rem,5.6vw,4.75rem)] leading-none">{copy.search.title}</h1>
        <p className="mt-3 text-lg text-(--c-muted)">{copy.search.description}</p>
        <div className="mt-6">
          <Suspense>
            <SearchBox key={query} locale={locale} />
          </Suspense>
        </div>
      </div>

      {query && hits.length === 0 ? (
        <p className="mt-8 text-lg text-(--c-muted)" aria-live="polite">
          {copy.search.noResultsFor(query)}
        </p>
      ) : null}

      {hits.length > 0 ? (
        <div className="mt-6 grid grid-cols-2 gap-2.5 md:mt-8 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {hits.map((hit, index) => (
            <PartCard
              key={hit.id}
              locale={locale}
              part={hit}
              meta={`${hit.brand} ${hit.model}, ${hit.type.toLowerCase()}`}
              eager={index < 4}
            />
          ))}
        </div>
      ) : null}

      {showroom ? (
        <div className="mt-9 space-y-9 md:mt-14 md:space-y-14">
          <div>
            <h2 className="v-display text-2xl leading-none md:text-4xl">{copy.search.tryCategory}</h2>
            <div className="mt-4 flex flex-wrap gap-2 md:mt-5">{showroom.types.slice(0, 12).map(chip)}</div>
            <details open={toate !== undefined} className="group mt-2">
              <summary className="v-chip v-chip-dark w-fit cursor-pointer group-open:hidden! [&::-webkit-details-marker]:hidden">
                {copy.common.allCategories}
              </summary>
              <div className="flex flex-wrap gap-2">{showroom.types.slice(12).map(chip)}</div>
            </details>
          </div>
          <div>
            <h2 className="v-display text-2xl leading-none md:text-4xl">{copy.search.tryBrand}</h2>
            <div className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(5.75rem,1fr))] gap-2 md:mt-5 md:grid-cols-6 md:gap-3">
              {showroom.brands.map((brand) => {
                const logo = brandLogo(brand.slug);
                return (
                  <Link
                    key={brand.slug}
                    href={catalogHref(locale, `/${brand.slug}`)}
                    title={brand.name}
                    className="flex h-18 flex-col items-center justify-center gap-1.5 rounded-lg bg-white p-1.5 md:h-24 md:gap-2 md:p-3 transition-shadow hover:shadow-[0_0_0_3px_var(--c-accent)]"
                  >
                    {logo ? (
                      <Image
                        src={logo}
                        alt=""
                        width={80}
                        height={40}
                        className="h-7 w-full object-contain"
                      />
                    ) : null}
                    <span className="max-w-full truncate text-sm font-semibold">
                      {brand.name}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
