import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getModelData } from "@/lib/vitrina/queries";
import { modelImage, photosFirst } from "@/lib/vitrina/images";
import { getPhotoOf } from "@/lib/vitrina/photos";
import { StaggerGroup } from "../../motion";
import { PartCard } from "../../part-card";
import { Strip } from "../../strip";
import type { Metadata } from "next";
import { catalogCopy, catalogHref } from "@/lib/vitrina/i18n";
import { brandMeta, carName, modelMeta, stockLead } from "@/lib/vitrina/phrases";
import { getRequestCatalogLocale } from "@/lib/vitrina/request-locale";
import { pageMetadata } from "@/lib/vitrina/seo";
import { collectionNode } from "@/lib/vitrina/structured-data";
import { JsonLd } from "../../json-ld";
import { Trail } from "../../trail";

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
  const { car, stock } = describe(data);
  return pageMetadata({
    locale,
    suffix: `/${brand}/${model}`,
    ...(car
      ? modelMeta(locale, { ...stock, car, years: data.model.years })
      : { ...brandMeta(locale, stock), title: `${data.model.name} — Autometal` }),
    image: modelImage(brand, model),
  });
}

function describe({ brand, model, groups, productCount }: NonNullable<Awaited<ReturnType<typeof getModelData>>>) {
  const car = carName(brand, model);
  return { car, stock: { car, count: productCount, types: groups.map((group) => group.sourceName) } };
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
  const { car, stock } = describe(data);
  const name = car ?? data.model.name;
  const lead = stockLead(locale, stock);
  const suffix = `/${data.brand.slug}/${data.model.slug}`;

  // Un tip necunoscut în URL (link vechi) arată toate piesele, nu o pagină goală.
  const selected = data.groups.filter((group) => group.slug === tip);
  const activeGroups = selected.length > 0 ? selected : data.groups;
  const photo = modelImage(data.brand.slug, data.model.slug);
  const base = catalogHref(locale, suffix);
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
      <JsonLd
        nodes={[
          collectionNode({
            locale,
            suffix,
            name,
            description: lead,
            items: data.groups.flatMap((group) =>
              group.products.map((product) => ({ name: product.description, suffix: `/piesa/${product.id}` })),
            ),
          }),
        ]}
      />
      <section className="bg-white">
        <div className="mx-auto grid max-w-7xl grid-cols-[1.15fr_1fr] items-center gap-4 px-5 pb-5 pt-18 sm:px-8 md:gap-10 md:pb-12 md:pt-28">
          <div className={photo ? undefined : "col-span-full"}>
            <Trail
              locale={locale}
              crumbs={[
                { name: data.brand.name, suffix: `/${data.brand.slug}` },
                { name: data.model.name, suffix },
              ]}
            />
            <h1 className="v-display mt-2 text-[clamp(1.95rem,5.6vw,5rem)] leading-[0.98] md:mt-3">{name}</h1>
            {car ? (
              <p className="mt-2 text-lg text-(--c-muted) md:mt-3 md:text-xl">
                {data.model.years ?? copy.common.allYears}
              </p>
            ) : null}
          </div>
          {photo ? (
            <div className="relative aspect-[3/2] overflow-hidden rounded-lg bg-(--c-surface-2)">
              <Image
                src={photo}
                alt={name}
                fill
                priority
                sizes="45vw"
                className="object-cover"
              />
            </div>
          ) : null}
          <p className="col-span-full max-w-3xl text-pretty text-lg leading-snug md:text-2xl">{lead}</p>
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
          {activeGroups.map((group) => (
            <div key={group.slug} id={group.slug} className="scroll-mt-36">
              <h2 className="v-display text-[1.75rem] leading-none md:text-5xl">{group.type}</h2>
              <StaggerGroup className="mt-4 grid grid-cols-2 gap-2.5 md:mt-5 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
                {group.products.toSorted(photosFirst(photoOf)).map((product) => (
                  <PartCard key={product.id} locale={locale} part={product} />
                ))}
              </StaggerGroup>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
