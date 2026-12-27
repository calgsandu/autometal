import Link from "next/link";
import { notFound } from "next/navigation";
import { getModelData, getPartsByCode } from "@/lib/vitrina/queries";
import { brandLogo, modelCut, modelImage, photoRank } from "@/lib/vitrina/images";
import { getPhotoOf } from "@/lib/vitrina/photos";
import { CarCutout } from "../../car-cut";
import { Garage } from "../../garage";
import { PartCell } from "../../part-card";
import { VEHICLES } from "../../vehicles";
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

  const name = `${data.brand.name} ${data.model.name}`;
  const base = catalogHref(locale, `/${data.brand.slug}/${data.model.slug}`);
  const crumbs = (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-white/75">
      <Link href={catalogHref(locale)} className="v-link hover:text-white">
        {copy.common.catalog}
      </Link>
      <span aria-hidden className="text-white/40">/</span>
      <Link href={catalogHref(locale, `/${data.brand.slug}`)} className="v-link hover:text-white">
        {data.brand.name}
      </Link>
    </nav>
  );
  const years = data.model.years ?? copy.common.allYears;

  // Trei modele au mașina lor ruginită, cu piesele de apăsat, ca pe prima pagină.
  const scene = VEHICLES.find((vehicle) => vehicle.path === `/${data.brand.slug}/${data.model.slug}`);
  const picked = scene ? await getPartsByCode(scene.parts.map((part) => part.code), locale) : null;
  const rusty = (scene?.parts ?? []).flatMap((part) => {
    const product = picked?.get(part.code);
    return product ? [{ ...part, ...product }] : [];
  });

  const groups = data.groups.map((group, groupIndex) => {
    const products = group.products
      .map((product) => ({ ...product, image: photoOf(product) }))
      .toSorted((a, b) => photoRank(a.image) - photoRank(b.image));
    const cell = (product: (typeof products)[number], index: number, big = false) => (
      // Mașina e deja în titlu: sub piesă rămân doar anii ei.
      <PartCell
        key={product.id}
        locale={locale}
        part={product}
        image={product.image}
        meta={product.years ?? ""}
        eager={groupIndex === 0 && index < 5}
        big={big}
      />
    );
    return {
      slug: group.slug,
      type: group.type,
      thumb: products[0].image,
      // O poză de 200 px, mărită, ar arăta tulbure.
      lead: photoRank(products[0].image) === 0 ? cell(products[0], 0, true) : null,
      cells: products.map((product, index) => ({
        from: product.from,
        to: product.to,
        photo: product.image != null,
        node: cell(product, index),
      })),
    };
  });

  return (
    <>
      <section className="v-blue v-studio overflow-hidden text-white">
        {scene && rusty.length > 0 ? (
          <Garage
            locale={locale}
            vehicles={[{ ...scene, parts: rusty }]}
            heading={
              <div className="mx-auto w-full max-w-7xl px-5 pt-20 sm:px-8 md:pt-28">
                {crumbs}
                <h1 className="v-display mt-2 text-[clamp(2.3rem,7.4vw,6rem)] leading-[0.95]">{name}</h1>
                <p className="mt-2 text-lg text-white/80 md:mt-4 md:text-xl">{years}</p>
              </div>
            }
          />
        ) : (
          <div className="mx-auto grid max-w-7xl px-5 pt-20 sm:px-8 md:pt-28 lg:grid-cols-[1fr_1.35fr] lg:gap-6 lg:pt-24">
            <div className="lg:self-center lg:pb-16">
              {crumbs}
              <h1 className="v-display mt-2 text-[clamp(2.3rem,6.6vw,5.75rem)] leading-[0.95]">{name}</h1>
              <p className="mt-2 text-lg text-white/80 md:mt-4 md:text-2xl">{years}</p>
            </div>
            <div className="v-floor pb-4 max-lg:mt-2 md:pb-8">
              <CarCutout
                id={`${data.brand.slug}-${data.model.slug}`}
                picture={{
                  cut: modelCut(data.brand.slug, data.model.slug),
                  photo: modelImage(data.brand.slug, data.model.slug),
                  logo: brandLogo(data.brand.slug),
                }}
                alt={name}
                arrive
                sizes="(min-width: 1024px) 700px, 94vw"
                className="aspect-[16/10] lg:aspect-[16/9.6]"
              />
            </div>
          </div>
        )}
      </section>

      <PartsByType locale={locale} base={base} groups={groups} />
    </>
  );
}
