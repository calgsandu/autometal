import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getModelData } from "@/lib/vitrina/queries";
import { modelImage, photosFirst } from "@/lib/vitrina/images";
import { getPhotoOf } from "@/lib/vitrina/photos";
import { PartCard } from "../../part-card";
import { PartsByType } from "./parts-by-type";
import type { Metadata } from "next";
import {
  catalogCopy,
  catalogHref,
  localeOf,
} from "@/lib/vitrina/i18n";

export const revalidate = 3600;

// Se fac la prima vizită, ca în pagina catalogului.
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; brand: string; model: string }>;
}): Promise<Metadata> {
  const [{ brand, model }, locale] = await Promise.all([
    params,
    localeOf(params),
  ]);
  const data = await getModelData(brand, model, locale);
  if (!data) return {};
  const suffix = `/${brand}/${model}`;
  return {
    title: locale === "ru"
      ? `${data.brand.name} ${data.model.name}: детали — Autometal`
      : `${data.brand.name} ${data.model.name}: piese — Autometal`,
    description: catalogCopy(locale).metadata.carDescription(`${data.brand.name} ${data.model.name}`),
    alternates: {
      canonical: catalogHref(locale, suffix),
      languages: { ro: catalogHref("ro", suffix), ru: catalogHref("ru", suffix) },
    },
  };
}

export default async function ModelPage({
  params,
}: {
  params: Promise<{ locale: string; brand: string; model: string }>;
}) {
  const [{ brand: brandSlug, model: modelSlug }, locale] = await Promise.all([
    params,
    localeOf(params),
  ]);
  const copy = catalogCopy(locale);
  const [photoOf, data] = await Promise.all([
    getPhotoOf(),
    getModelData(brandSlug, modelSlug, locale),
  ]);
  if (!data) notFound();

  const photo = modelImage(data.brand.slug, data.model.slug);

  return (
    <>
      <section className="bg-white">
        <div className="mx-auto grid max-w-7xl grid-cols-[1.15fr_1fr] items-center gap-4 px-5 pb-5 pt-18 sm:px-8 md:gap-10 md:pb-12 md:pt-28">
          <div className="only:col-span-full">
            <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-(--c-muted)">
              <Link href={catalogHref(locale)} className="transition-colors hover:text-(--c-ink)">
                {copy.common.catalog}
              </Link>
              <span aria-hidden className="text-(--c-faint)">/</span>
              <Link
                href={catalogHref(locale, `/${data.brand.slug}`)}
                className="transition-colors hover:text-(--c-ink)"
              >
                {data.brand.name}
              </Link>
            </nav>
            <h1 className="v-display mt-2 text-[clamp(1.95rem,5.6vw,5rem)] leading-[0.98] md:mt-3">
              {data.brand.name} {data.model.name}
            </h1>
            <p className="mt-2 text-lg text-(--c-muted) md:mt-3 md:text-xl">
              {data.model.years ?? copy.common.allYears}
            </p>
          </div>
          {photo ? (
            <div className="relative aspect-[3/2] overflow-hidden rounded-lg bg-[#b3b1b1]">
              <Image
                src={photo}
                alt={`${data.brand.name} ${data.model.name}`}
                fill
                priority
                decoding="sync"
                sizes="45vw"
                className="object-cover"
              />
            </div>
          ) : null}
        </div>
      </section>

      <PartsByType
        locale={locale}
        base={catalogHref(locale, `/${data.brand.slug}/${data.model.slug}`)}
        groups={data.groups.map((group, groupIndex) => ({
          slug: group.slug,
          type: group.type,
          parts: group.products
            .toSorted(photosFirst(photoOf))
            .map((product, index) => (
              <PartCard key={product.id} locale={locale} part={product} eager={groupIndex === 0 && index < 4} />
            )),
        }))}
      />
    </>
  );
}
