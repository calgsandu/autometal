import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getModelData } from "@/lib/vitrina/queries";
import { modelImage, photosFirst } from "@/lib/vitrina/images";
import { getPhotoOf } from "@/lib/vitrina/photos";
import { PartCard } from "../../part-card";
import { Strip } from "../../strip";
import type { Metadata } from "next";
import {
  catalogCopy,
  catalogHref,
} from "@/lib/vitrina/i18n";
import { getRequestCatalogLocale } from "@/lib/vitrina/request-locale";

export const revalidate = 3600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ brand: string; model: string }>;
}): Promise<Metadata> {
  const [{ brand, model }, locale] = await Promise.all([
    params,
    getRequestCatalogLocale(),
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
  searchParams,
}: {
  params: Promise<{ brand: string; model: string }>;
  searchParams: Promise<{ tip?: string }>;
}) {
  const [{ brand: brandSlug, model: modelSlug }, { tip }, locale] = await Promise.all([
    params,
    searchParams,
    getRequestCatalogLocale(),
  ]);
  const copy = catalogCopy(locale);
  const [photoOf, data] = await Promise.all([
    getPhotoOf(),
    getModelData(brandSlug, modelSlug, locale),
  ]);
  if (!data) notFound();

  // Un tip necunoscut în URL (link vechi) arată toate piesele, nu o pagină goală.
  const selected = data.groups.filter((group) => group.slug === tip);
  const activeGroups = selected.length > 0 ? selected : data.groups;
  const photo = modelImage(data.brand.slug, data.model.slug);
  const base = catalogHref(locale, `/${data.brand.slug}/${data.model.slug}`);
  const hrefFor = (nextTip: string | null) =>
    nextTip ? `${base}?tip=${encodeURIComponent(nextTip)}` : base;
  const activeTip = selected.length > 0 ? tip : undefined;
  // Filtrele sunt taburi de text cu linie sub cel activ, nu pastile. Linia e umbră:
  // `border-transparent` nu trece de regula nelayerizată din UI-ul Neon Auth.
  const tab = (active: boolean) =>
    `block whitespace-nowrap py-4 font-semibold transition-colors ${
      active
        ? "text-(--c-ink) shadow-[inset_0_-4px_0_var(--c-accent)]"
        : "text-(--c-muted) hover:text-(--c-ink)"
    }`;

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

      <div className="sticky top-16 z-30 border-y border-(--c-line) bg-white">
        <div className="mx-auto flex max-w-7xl items-center gap-6 px-5 sm:px-8">
          <nav aria-label={copy.model.categories} className="min-w-0 flex-1">
            <Strip locale={locale} listClassName="gap-6">
              <li className="shrink-0">
                <Link href={hrefFor(null)} className={tab(!activeTip)} scroll={false}>
                  {copy.common.all}
                </Link>
              </li>
              {data.groups.map((group) => (
                <li key={group.slug} className="shrink-0">
                  <Link href={hrefFor(group.slug)} className={tab(activeTip === group.slug)} scroll={false}>
                    {group.type}
                  </Link>
                </li>
              ))}
            </Strip>
          </nav>
        </div>
      </div>

      <section className="mx-auto max-w-7xl px-5 pb-12 pt-7 sm:px-8 md:pb-28 md:pt-14">
        <div className="space-y-9 md:space-y-16">
          {activeGroups.map((group, groupIndex) => (
            <div key={group.slug} id={group.slug} className="scroll-mt-36">
              <h2 className="v-display text-[1.75rem] leading-none md:text-5xl">{group.type}</h2>
              <div className="mt-4 grid grid-cols-2 gap-2.5 md:mt-5 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
                {group.products.toSorted(photosFirst(photoOf)).map((product, index) => (
                  <PartCard key={product.id} locale={locale} part={product} eager={groupIndex === 0 && index < 4} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
