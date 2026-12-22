import type { Metadata } from "next";
import Image from "next/image";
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
import { PartList } from "../../part-card";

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
  const picture = typeCutout(type.sourceName) ?? coverPhoto(samples[type.sourceName] ?? [], photoOf);
  const parts = type.parts.toSorted(photosFirst(photoOf));
  const brands = type.brands.map(({ name, slug, models }) => ({
    name,
    slug,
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
      <PageHead
        locale={locale}
        crumbs={[
          { name: copy.categories.title, suffix: "/categorii" },
          { name: title, suffix },
        ]}
        title={title}
        picture={
          picture ? (
            <div className="relative aspect-[2/1]">
              <Image src={picture} alt="" fill priority decoding="sync" sizes="45vw" className="object-contain" />
            </div>
          ) : null
        }
      />

      <section className="mx-auto max-w-7xl px-5 pb-12 pt-7 sm:px-8 md:pb-28 md:pt-14">
        {parts.length > 0 ? (
          <PartList
            locale={locale}
            parts={parts.map((part) => ({
              part,
              note: carName({ name: part.brand, slug: part.brandSlug }, { name: part.model }),
            }))}
          />
        ) : (
          <>
            <h2 className="v-display text-[1.75rem] leading-none md:text-5xl">{copy.home.brandsTitle}</h2>
            <div className="mt-5 md:mt-10">
              <BrandGrid brands={brands.map((brand) => ({ ...brand, href: catalogHref(locale, brand.suffix) }))} />
            </div>
          </>
        )}
      </section>
    </>
  );
}
