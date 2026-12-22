import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getProductDetails, type ProductDetails } from "@/lib/vitrina/queries";
import { modelImage } from "@/lib/vitrina/images";
import { getPhotoOf } from "@/lib/vitrina/photos";
import { slugify } from "@/lib/vitrina/slug";
import { StaggerGroup } from "../../motion";
import { PartCard, PartPlaceholder } from "../../part-card";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { STORE } from "@/lib/store";
import { catalogCopy, catalogHref, type CatalogLocale } from "@/lib/vitrina/i18n";
import { carName, partMeta, partName } from "@/lib/vitrina/phrases";
import { getRequestCatalogLocale } from "@/lib/vitrina/request-locale";
import { pageMetadata } from "@/lib/vitrina/seo";
import { partNodes } from "@/lib/vitrina/structured-data";
import { JsonLd } from "../../json-ld";
import { Trail } from "../../trail";

export const revalidate = 3600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const [{ id }, locale] = await Promise.all([params, getRequestCatalogLocale()]);
  const product = await getProductDetails(id, locale);
  if (!product) return {};
  return pageMetadata({
    locale,
    suffix: `/piesa/${id}`,
    ...partMeta(locale, describe(product, locale)),
    image: (await getPhotoOf())(product),
  });
}

function describe(product: ProductDetails, locale: CatalogLocale) {
  return {
    description: product.description,
    car: carName(product.brand, product.model),
    years: product.years,
    code: product.code,
    price: product.priceLei != null ? catalogCopy(locale).common.price(product.priceLei) : null,
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, locale] = await Promise.all([params, getRequestCatalogLocale()]);
  const copy = catalogCopy(locale);
  const product = await getProductDetails(id, locale);
  if (!product) notFound();

  const realImage = (await getPhotoOf())(product);
  const modelSuffix = `/${product.brand.slug}/${product.model.slug}`;
  const modelHref = catalogHref(locale, modelSuffix);

  const car = carName(product.brand, product.model);
  const carPhoto = modelImage(product.brand.slug, product.model.slug);
  const specs: [string, ReactNode][] = [];
  // Prima e mașina principală, care stă deja lângă poza ei.
  const otherCars = product.compatibility.slice(1);
  if (otherCars.length > 0) {
    specs.push([
      copy.product.compatibility,
      otherCars.map((car) => (
        <span key={car} className="block">
          {car}
        </span>
      )),
    ]);
  }
  if (product.notes) specs.push([copy.product.notes, product.notes]);

  const suffix = `/piesa/${product.id}`;
  const words = describe(product, locale);

  return (
    <>
      <JsonLd
        nodes={partNodes({
          locale,
          suffix,
          name: partName(words),
          description: partMeta(locale, words).description,
          category: product.type,
          code: product.code,
          image: realImage,
          priceLei: product.priceLei,
        })}
      />
      <section className="bg-white">
        <div className="mx-auto max-w-7xl px-5 pb-8 pt-18 sm:px-8 md:pb-16 md:pt-28">
          <Trail
            locale={locale}
            crumbs={[
              { name: product.brand.name, suffix: `/${product.brand.slug}` },
              { name: product.model.name, suffix: modelSuffix },
              { name: product.type, suffix: `${modelSuffix}?tip=${encodeURIComponent(slugify(product.typeSource))}` },
              { name: product.description, suffix },
            ]}
          />

          <div className="mt-4 grid grid-cols-1 items-center gap-6 md:mt-6 lg:grid-cols-[1.2fr_1fr] lg:gap-16">
            {/* Pozele au fundal alb, ca secțiunea: piesa stă direct pe pagină, fără chenar. */}
            <div className="relative aspect-[8/5] md:aspect-[4/3]">
              {realImage ? (
                <Image
                  src={realImage}
                  alt={product.description}
                  fill
                  priority
                  sizes="(min-width: 1024px) 55vw, 100vw"
                  className="v-part object-contain"
                />
              ) : (
                <div className="absolute inset-0 overflow-hidden rounded-lg">
                  <PartPlaceholder locale={locale} />
                </div>
              )}
            </div>

            <div>
              <h1 className="v-display text-[clamp(1.95rem,4vw,3.5rem)] leading-[1.02]">{product.description}</h1>
              <p className="mt-2 text-lg text-(--c-muted) md:mt-4 md:text-xl">
                {product.code ? (
                  <>
                    {copy.product.code} <span className="font-semibold text-(--c-ink)">{product.code}</span>
                  </>
                ) : null}
                {product.isLocal ? <span className="block">{copy.common.local}</span> : null}
              </p>

              {product.priceLei != null ? (
                <div className="mt-6">
                  <p className="v-display text-5xl leading-none tabular-nums">{copy.common.price(product.priceLei)}</p>
                  {product.pairPriceLei != null ? (
                    <p className="mt-2 text-(--c-muted)">
                      {copy.product.pairPrice(copy.common.price(product.pairPriceLei))}
                    </p>
                  ) : null}
                </div>
              ) : null}

              <Link href={modelHref} className="group mt-5 flex items-center gap-4 md:mt-8 md:gap-5">
                {carPhoto ? (
                  <span className="relative block aspect-[3/2] w-32 shrink-0 overflow-hidden rounded-lg bg-(--c-surface-2) md:w-44">
                    <Image src={carPhoto} alt="" fill sizes="176px" className="object-cover" />
                  </span>
                ) : null}
                <span>
                  <span className="block text-lg font-semibold leading-snug transition-colors group-hover:text-(--c-accent) md:text-xl">
                    {car ?? product.model.name}
                  </span>
                  {car ? (
                    <span className="block text-(--c-muted) md:text-lg">{product.years ?? copy.common.allYears}</span>
                  ) : null}
                </span>
              </Link>

              {specs.length > 0 ? (
                <dl className="mt-5 divide-y divide-(--c-line) border-y border-(--c-line) md:mt-8">
                  {specs.map(([label, value]) => (
                    <div key={label} className="flex justify-between gap-6 py-2.5 md:py-3.5">
                      <dt className="shrink-0 text-(--c-muted)">{label}</dt>
                      <dd className="text-right font-semibold">{value}</dd>
                    </div>
                  ))}
                </dl>
              ) : null}

              {product.priceLei == null ? <p className="mt-6 text-lg md:mt-8">{copy.product.askPrice}</p> : null}
              <div className="mt-4 flex flex-wrap items-center gap-x-7 gap-y-4">
                <a
                  href={STORE.phoneHref}
                  className="v-display whitespace-nowrap rounded-lg bg-(--c-accent) px-5 py-3.5 text-xl leading-none text-white md:px-7 md:py-4 md:text-2xl transition-colors hover:bg-(--c-accent-hover)"
                >
                  {copy.common.call} {STORE.phone}
                </a>
                <a
                  href={STORE.mapsUrl}
                  target="_blank"
                  rel="noopener"
                  className="font-semibold underline decoration-(--c-line-strong) decoration-2 underline-offset-4 transition-colors hover:decoration-(--c-accent)"
                >
                  {copy.shop.address}
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {product.related.length > 0 ? (
        <section className="mx-auto max-w-7xl px-5 pb-12 pt-7 sm:px-8 md:pb-28 md:pt-14">
          <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-3">
            <h2 className="v-display text-[1.75rem] leading-none md:text-5xl">
              {car ? `${copy.product.otherPartsFor} ${car}` : copy.product.related}
            </h2>
            <Link
              href={modelHref}
              className="text-lg font-semibold underline decoration-(--c-line-strong) decoration-2 underline-offset-4 transition-colors hover:decoration-(--c-accent)"
            >
              {copy.common.all}
            </Link>
          </div>
          <StaggerGroup className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4">
            {product.related.map((entry) => (
              <PartCard key={entry.id} locale={locale} part={entry} meta={entry.type} />
            ))}
          </StaggerGroup>
        </section>
      ) : null}
    </>
  );
}
