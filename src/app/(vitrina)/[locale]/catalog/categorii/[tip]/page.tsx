import { ViewTransition } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { coverPhoto, photosFirst } from "@/lib/vitrina/images";
import { catalogCopy, catalogHref, localeOf } from "@/lib/vitrina/i18n";
import { getPhotoOf } from "@/lib/vitrina/photos";
import { carName, typeLead, typeMeta, typeTitle } from "@/lib/vitrina/phrases";
import { getTypeData, getTypeSamples } from "@/lib/vitrina/queries";
import { modelTypeSuffix, pageMetadata, TYPE_INDEX_FROM, typeBrandSuffix } from "@/lib/vitrina/seo";
import { collectionNode } from "@/lib/vitrina/structured-data";
import { BrandGrid } from "../../brand-grid";
import { JsonLd } from "../../json-ld";
import { typeCutout } from "../../main-types";
import { PageHead } from "../../page-head";
import { PartSheet } from "../../part-card";
import { Photo } from "../../photo";

export const revalidate = 3600;

// Se fac la prima vizită, ca în pagina catalogului.
export function generateStaticParams() {
  return [];
}

type Params = { params: Promise<{ locale: string; tip: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const [{ tip }, locale] = await Promise.all([params, localeOf(params)]);
  const type = await getTypeData(tip, locale);
  if (!type) return {};
  return pageMetadata({
    locale,
    suffix: `/categorii/${tip}`,
    ...typeMeta(locale, type, type.brands),
    index: type.count >= TYPE_INDEX_FROM,
  });
}

/** O categorie: dacă are puține piese, le vezi direct; altfel alegi întâi marca mașinii. */
export default async function CategoryPage({ params }: Params) {
  const [{ tip }, locale] = await Promise.all([params, localeOf(params)]);
  const [type, samples, photoOf] = await Promise.all([getTypeData(tip, locale), getTypeSamples(), getPhotoOf()]);
  if (!type) notFound();

  const copy = catalogCopy(locale);
  const suffix = `/categorii/${tip}`;
  const title = typeTitle(locale, type);
  const cut = typeCutout(type.sourceName);
  const photo = cut ? null : coverPhoto(samples[type.sourceName] ?? [], photoOf);
  const parts = type.parts.toSorted(photosFirst(photoOf));
  const brands = type.brands.map(({ name, slug, count, models }) => ({
    name,
    slug,
    count,
    // O marcă cu un singur model nu mai are din ce alege.
    suffix: models.length > 1 ? typeBrandSuffix(tip, slug) : modelTypeSuffix(`/${slug}/${models[0].slug}`, tip),
  }));

  return (
    <>
      <JsonLd
        nodes={[
          collectionNode({
            locale,
            suffix,
            name: title,
            description: typeLead(locale, type.sourceName, type.brands),
            items:
              parts.length > 0
                ? parts.map((part) => ({ name: part.description, suffix: `/piesa/${part.id}` }))
                : brands.map((brand) => ({ name: `${title} ${brand.name}`, suffix: brand.suffix })),
          }),
        ]}
      />
      <div className="v-side relative z-20 pt-5 md:pt-9">
        <div className="lg:max-w-[52%]">
          <PageHead
            locale={locale}
            crumbs={[
              { name: copy.categories.title, suffix: "/categorii" },
              { name: title, suffix },
            ]}
            title={title}
          />
          {cut || photo ? null : <p className="mt-2 text-lg text-(--c-muted) md:mt-3 md:text-xl">{copy.common.parts(type.count)}</p>}
        </div>
      </div>
      {cut || photo ? (
        <div className="v-wall v-wall-fresh [--floor:1.6rem] [--paint:64%] md:[--floor:2.6rem] lg:-mt-24 lg:[--halou:-470%] lg:[--paint:50%]">
          <div className="v-side relative z-10 grid lg:grid-cols-[1fr_1.75fr] lg:items-end">
            <p className="v-display mb-2.5 mt-2 text-lg text-(--c-muted) lg:mb-14 lg:text-5xl lg:leading-none lg:text-white">
              {copy.common.parts(type.count)}
            </p>
            <div className="mx-auto w-[86%] lg:w-[min(92%,88svh)]">
              <ViewTransition name={`categorie-${type.slug}`} share="drum" enter="sosire" default="none">
                {cut ? (
                  <span className="relative block aspect-[2/1]">
                    {/* Piesa poate fi mai îngustă decât cadrul ei; umbra nu iese pe lângă ea. */}
                    <span aria-hidden className="v-shadow inset-x-[14%]!" />
                    <Photo
                      src={cut}
                      alt=""
                      fill
                      preload
                      fetchPriority="high"
                      decoding="sync"
                      sizes="(min-width: 1024px) 760px, 86vw"
                      className="v-spare-cut object-contain object-bottom"
                    />
                  </span>
                ) : (
                  <span className="v-board v-schelet mb-3 block aspect-[2/1] md:mb-5">
                    <Photo src={photo!} alt="" fill preload fetchPriority="high" decoding="sync" sizes="(min-width: 1024px) 760px, 86vw" className="object-contain p-5 md:p-9" />
                  </span>
                )}
              </ViewTransition>
            </div>
          </div>
        </div>
      ) : null}

      <section className="v-side pb-14 pt-8 md:pb-28 md:pt-16">
        {parts.length > 0 ? (
          <PartSheet
            locale={locale}
            parts={parts.map((part) => ({
              ...part,
              image: photoOf(part),
              meta: carName({ name: part.brand, slug: part.brandSlug }, { name: part.model }),
            }))}
          />
        ) : (
          <>
            <h2 className="v-display v-h2">{copy.home.brandsTitle}</h2>
            <div className="mt-4 md:mt-9">
              <BrandGrid
                locale={locale}
                brands={brands.map((brand) => ({ ...brand, href: catalogHref(locale, brand.suffix) }))}
              />
            </div>
          </>
        )}
      </section>
    </>
  );
}
