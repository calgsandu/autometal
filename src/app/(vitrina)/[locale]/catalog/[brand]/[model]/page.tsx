import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getBrandData, getModelData, getPartsByCode } from "@/lib/vitrina/queries";
import { brandLogo, modelCut, modelImage, photoRank } from "@/lib/vitrina/images";
import { getPhotoOf } from "@/lib/vitrina/photos";
import { CarCutout } from "../../car-cut";
import { Garage } from "../../garage";
import { Name } from "../../name";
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
  if (!data) {
    // Un model împărțit pe generații („Transit” → „Transit MK6-MK7”): linkurile vechi duc la marcă.
    const brand = await getBrandData(brandSlug, locale);
    if (brand?.models.some((model) => model.slug.startsWith(`${modelSlug}-`))) {
      redirect(catalogHref(locale, `/${brandSlug}`));
    }
    notFound();
  }

  const name = `${data.brand.name} ${data.model.name}`;
  const base = catalogHref(locale, `/${data.brand.slug}/${data.model.slug}`);
  const car = (
    <>
      <Name>{data.brand.name}</Name> {data.model.name}
    </>
  );
  const title = (
    <>
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-(--c-muted)">
        <Link href={catalogHref(locale)} className="v-link hover:text-(--c-accent)">
          {copy.common.catalog}
        </Link>
        <span aria-hidden className="text-(--c-faint)">/</span>
        <Link href={catalogHref(locale, `/${data.brand.slug}`)} className="v-link hover:text-(--c-accent)">
          {data.brand.name}
        </Link>
      </nav>
      <h1 className="v-display v-h1 mt-1 md:mt-2">{car}</h1>
    </>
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
    return {
      slug: group.slug,
      type: group.type,
      thumb: products[0].image,
      cells: products.map((product, index) => ({
        from: product.from,
        to: product.to,
        photo: product.image != null,
        // Mașina e deja în titlu: sub piesă rămân doar anii ei.
        node: (
          <PartCell
            key={product.id}
            locale={locale}
            part={product}
            image={product.image}
            meta={product.years ?? ""}
            eager={groupIndex === 0 && index < 6}
          />
        ),
      })),
    };
  });

  const picture = {
    cut: modelCut(data.brand.slug, data.model.slug),
    photo: modelImage(data.brand.slug, data.model.slug),
    logo: brandLogo(data.brand.slug),
  };

  return (
    <>
      {scene && rusty.length > 0 ? (
        <Garage
          locale={locale}
          vehicles={[{ ...scene, parts: rusty }]}
          heading={
            <>
              {title}
              <p className="mt-2 text-lg text-(--c-muted) md:mt-3 md:text-xl">{years}</p>
            </>
          }
        />
      ) : (
        <section>
          <div className="v-side relative z-20 pt-5 md:pt-9">
            <div className="lg:max-w-[52%]">{title}</div>
          </div>
          {/* Anii stau scriși pe perete, lângă mașină: după ei se vede dacă e generația bună. */}
          <div className="v-wall v-wall-fresh [--floor:1.6rem] [--paint:52%] md:[--floor:2.6rem] lg:-mt-32">
            <div className="v-side relative z-10 grid lg:grid-cols-[1fr_1.75fr] lg:items-end">
              <p className="mt-2 flex items-baseline justify-between gap-4 text-(--c-muted) lg:mb-14 lg:block lg:text-white">
                <span className="v-display text-lg lg:block lg:text-5xl lg:leading-none">{years}</span>
                <span className="lg:mt-3 lg:block lg:text-xl">
                  {copy.common.parts(data.groups.reduce((sum, group) => sum + group.products.length, 0))}
                </span>
              </p>
              <div className="relative mx-auto w-full lg:w-[min(100%,96svh)]">
                {picture.cut ? <span aria-hidden className="v-shadow" /> : null}
                <CarCutout
                  id={`${data.brand.slug}-${data.model.slug}`}
                  picture={picture}
                  alt={name}
                  arrive
                  sizes="(min-width: 1024px) 860px, 94vw"
                  className="aspect-[16/10] lg:aspect-[16/9.6]"
                />
              </div>
            </div>
          </div>
        </section>
      )}

      <PartsByType locale={locale} base={base} car={car} groups={groups} />
    </>
  );
}
