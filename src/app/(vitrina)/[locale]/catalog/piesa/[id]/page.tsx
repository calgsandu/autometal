import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getProductDetails } from "@/lib/vitrina/queries";
import { modelImage } from "@/lib/vitrina/images";
import { getPhotoOf } from "@/lib/vitrina/photos";
import { slugify } from "@/lib/vitrina/slug";
import { PartCard, PartPlaceholder } from "../../part-card";
import type { Metadata } from "next";
import { Fragment, type ReactNode } from "react";
import { STORE } from "@/lib/company";
import { catalogCopy, catalogHref, localeOf } from "@/lib/vitrina/i18n";

export const revalidate = 3600;

// Se fac la prima vizită, ca în pagina catalogului.
export function generateStaticParams() {
  return [];
}

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}): Promise<Metadata> {
  const [{ id }, locale] = await Promise.all([params, localeOf(params)]);
  const product = await getProductDetails(id, locale);
  if (!product) return {};
  const copy = catalogCopy(locale);
  const suffix = `/piesa/${id}`;
  return {
    title: `${product.description}, ${product.brand.name} ${product.model.name} — Autometal`,
    description: [
      `${product.brand.name} ${product.model.name}`,
      product.years,
      product.code ? `${copy.product.code} ${product.code}` : product.type,
      product.priceLei != null ? copy.common.price(product.priceLei) : null,
    ]
      .filter(Boolean)
      .join(", "),
    alternates: {
      canonical: catalogHref(locale, suffix),
      languages: { ro: catalogHref("ro", suffix), ru: catalogHref("ru", suffix) },
    },
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const [{ id }, locale] = await Promise.all([params, localeOf(params)]);
  const copy = catalogCopy(locale);
  const product = await getProductDetails(id, locale);
  if (!product) notFound();

  const realImage = (await getPhotoOf())(product);
  const modelHref = catalogHref(locale, `/${product.brand.slug}/${product.model.slug}`);

  const carPhoto = modelImage(product.brand.slug, product.model.slug);
  const crumbs = [
    [copy.common.catalog, catalogHref(locale)],
    [product.brand.name, catalogHref(locale, `/${product.brand.slug}`)],
    [product.model.name, modelHref],
    [product.type, `${modelHref}?tip=${encodeURIComponent(slugify(product.typeSource))}`],
  ];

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

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: `${product.description}, ${product.brand.name} ${product.model.name}`,
    category: product.type,
    ...(product.code ? { sku: product.code } : {}),
    ...(realImage ? { image: new URL(realImage, siteUrl).toString() } : {}),
    ...(product.priceLei != null
      ? { offers: { "@type": "Offer", price: product.priceLei, priceCurrency: "MDL" } }
      : {}),
  };

  return (
    <>
      {product.priceLei != null ? (
        <script
          type="application/ld+json"
          // `<` scăpat: denumirile vin din baza de date.
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
        />
      ) : null}
      <section className="bg-white">
        <div className="mx-auto max-w-7xl px-5 pb-8 pt-18 sm:px-8 md:pb-16 md:pt-28">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-(--c-muted)">
            {crumbs.map(([label, href], index) => (
              <Fragment key={href}>
                {index > 0 ? <span aria-hidden className="text-(--c-faint)">/</span> : null}
                <Link href={href} className="transition-colors hover:text-(--c-ink)">
                  {label}
                </Link>
              </Fragment>
            ))}
          </nav>

          <div className="mt-4 grid grid-cols-1 items-center gap-6 md:mt-6 lg:grid-cols-[1.2fr_1fr] lg:gap-16">
            {/* Pozele au fundal alb, ca secțiunea: piesa stă direct pe pagină, fără chenar. */}
            <div className="relative aspect-[8/5] md:aspect-[4/3]">
              {realImage ? (
                <Image
                  src={realImage}
                  alt={product.description}
                  fill
                  priority
                  decoding="sync"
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
                    <Image src={carPhoto} alt="" fill sizes="176px" loading="eager" decoding="sync" className="object-cover" />
                  </span>
                ) : null}
                <span>
                  <span className="block text-lg font-semibold leading-snug transition-colors group-hover:text-(--c-accent) md:text-xl">
                    {product.brand.name} {product.model.name}
                  </span>
                  <span className="block text-(--c-muted) md:text-lg">{product.years ?? copy.common.allYears}</span>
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

              <div className="mt-6 flex flex-wrap items-center gap-x-7 gap-y-4 md:mt-8">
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
              {copy.product.otherPartsFor} {product.brand.name} {product.model.name}
            </h2>
            <Link
              href={modelHref}
              className="text-lg font-semibold underline decoration-(--c-line-strong) decoration-2 underline-offset-4 transition-colors hover:decoration-(--c-accent)"
            >
              {copy.common.all}
            </Link>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4">
            {product.related.map((entry) => (
              <PartCard key={entry.id} locale={locale} part={entry} meta={entry.type} />
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
