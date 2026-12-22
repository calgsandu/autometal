import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { brandLogo, photosFirst } from "@/lib/vitrina/images";
import { catalogCopy, catalogHref } from "@/lib/vitrina/i18n";
import { getPhotoOf } from "@/lib/vitrina/photos";
import { carName, typeLead, typeMeta, typeTitle } from "@/lib/vitrina/phrases";
import { getTypeData } from "@/lib/vitrina/queries";
import { getRequestCatalogLocale } from "@/lib/vitrina/request-locale";
import { pageMetadata, TYPE_INDEX_FROM } from "@/lib/vitrina/seo";
import { collectionNode } from "@/lib/vitrina/structured-data";
import { PageHead } from "../../info-page";
import { JsonLd } from "../../json-ld";
import { MAIN_TYPES } from "../../main-types";
import { PartCard } from "../../part-card";

type Params = { params: Promise<{ tip: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const [{ tip }, locale] = await Promise.all([params, getRequestCatalogLocale()]);
  const type = await getTypeData(tip, locale);
  if (!type) return {};
  return pageMetadata({
    locale,
    suffix: `/categorii/${tip}`,
    ...typeMeta(locale, type, type.brands),
    index: type.count >= TYPE_INDEX_FROM,
  });
}

export default async function CategoryPage({ params }: Params) {
  const [{ tip }, locale] = await Promise.all([params, getRequestCatalogLocale()]);
  const [type, photoOf] = await Promise.all([getTypeData(tip, locale), getPhotoOf()]);
  if (!type) notFound();

  const copy = catalogCopy(locale);
  const suffix = `/categorii/${tip}`;
  const title = typeTitle(locale, type);
  const lead = typeLead(locale, type.sourceName, type.brands);
  const cutout = MAIN_TYPES.find((entry) => entry.type === type.sourceName)?.slug;
  const modelSuffix = (brand: string, model: string) => `/${brand}/${model}?tip=${tip}`;
  // Un singur model n-are din ce alege: piesele lui sunt chiar mai jos.
  const choose = type.parts.length === 0 || type.brands.length > 1 || type.brands[0].models.length > 1;

  return (
    <>
      <JsonLd
        nodes={[
          collectionNode({
            locale,
            suffix,
            name: title,
            description: lead,
            items: type.brands.flatMap((brand) =>
              brand.models.map((model) => ({
                name: `${title}: ${carName(brand, model) ?? model.name}`,
                suffix: modelSuffix(brand.slug, model.slug),
              })),
            ),
          }),
        ]}
      />
      <div className="relative bg-white">
        <PageHead
          locale={locale}
          crumbs={[
            { name: copy.categories.title, suffix: "/categorii" },
            { name: title, suffix },
          ]}
          title={title}
          lead={lead}
        />
        {cutout ? (
          <Image
            src={`/vitrina/piese/${cutout}.webp`}
            alt=""
            width={360}
            height={240}
            className="pointer-events-none absolute bottom-10 right-[max(2rem,calc(50vw-38rem))] hidden h-44 w-72 object-contain xl:block"
          />
        ) : null}
      </div>

      {choose ? (
        <section className="mx-auto max-w-7xl px-5 pb-4 pt-8 last:pb-12 sm:px-8 md:pb-8 md:pt-14 md:last:pb-24">
          <h2 className="v-display text-[1.75rem] leading-none md:text-5xl">{copy.categories.cars}</h2>
          <ul className="mt-2 divide-y divide-(--c-line) md:mt-6">
            {type.brands.map((brand) => {
              const logo = brandLogo(brand.slug);
              return (
                <li key={brand.slug} className="grid gap-3 py-5 md:grid-cols-[15rem_1fr] md:gap-8 md:py-7">
                  <h3 className="flex h-11 items-center gap-3 text-lg font-semibold md:text-xl">
                    {logo ? (
                      <span className="grid h-11 w-14 shrink-0 place-items-center rounded-md bg-white">
                        <Image src={logo} alt="" width={80} height={48} className="h-8 w-11 object-contain" />
                      </span>
                    ) : null}
                    {brand.name}
                  </h3>
                  <ul className="flex flex-wrap gap-2">
                    {brand.models.map((model) => (
                      <li key={model.slug}>
                        <Link href={catalogHref(locale, modelSuffix(brand.slug, model.slug))} className="v-chip">
                          {model.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {type.parts.length > 0 ? (
        <section className="mx-auto grid max-w-7xl grid-cols-2 gap-2.5 px-5 pb-12 pt-6 sm:grid-cols-3 sm:gap-4 sm:px-8 md:pb-28 md:pt-12 lg:grid-cols-4">
          {type.parts.toSorted(photosFirst(photoOf)).map((part) => (
            <PartCard
              key={part.id}
              locale={locale}
              part={part}
              meta={carName({ name: part.brand, slug: part.brandSlug }, { name: part.model }) ?? part.model}
            />
          ))}
        </section>
      ) : null}
    </>
  );
}
