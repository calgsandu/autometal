import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getProductDetails } from "@/lib/vitrina/queries";
import { getPhotoOf } from "@/lib/vitrina/photos";
import { StaggerGroup } from "../../motion";
import { PartCard, PartPlaceholder } from "../../part-card";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { STORE } from "@/lib/company";
import { catalogCopy, catalogHref } from "@/lib/vitrina/i18n";
import { getRequestCatalogLocale } from "@/lib/vitrina/request-locale";

export const revalidate = 3600;

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const [{ id }, locale] = await Promise.all([params, getRequestCatalogLocale()]);
  const product = await getProductDetails(id, locale);
  if (!product) return {};
  const copy = catalogCopy(locale);
  const suffix = `/piesa/${id}`;
  return {
    title: `${product.description}, ${product.brand.name} ${product.model.name} — MetalAuto`,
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
  params: Promise<{ id: string }>;
}) {
  const [{ id }, locale] = await Promise.all([params, getRequestCatalogLocale()]);
  const copy = catalogCopy(locale);
  const product = await getProductDetails(id, locale);
  if (!product) notFound();

  const realImage = (await getPhotoOf())(product);
  const modelHref = catalogHref(locale, `/${product.brand.slug}/${product.model.slug}`);

  const specs: [string, ReactNode][] = [
    [copy.product.car, `${product.brand.name} ${product.model.name}`],
    [copy.product.years, product.years ?? copy.common.allYears],
    [copy.product.category, product.type],
  ];
  if (product.compatibility.length > 0) {
    specs.push([
      copy.product.compatibility,
      product.compatibility.map((car) => (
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
      <section className="mx-auto max-w-7xl px-5 pb-16 pt-24 sm:px-8 md:pb-24 md:pt-28">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-(--c-muted)">
          <Link href={catalogHref(locale)} className="transition-colors hover:text-(--c-ink)">
            {copy.common.catalog}
          </Link>
          <span aria-hidden className="text-(--c-faint)">/</span>
          <Link
            href={catalogHref(locale, `/${product.brand.slug}`)}
            className="transition-colors hover:text-(--c-ink)"
          >
            {product.brand.name}
          </Link>
          <span aria-hidden className="text-(--c-faint)">/</span>
          <Link href={modelHref} className="transition-colors hover:text-(--c-ink)">
            {product.model.name}
          </Link>
        </nav>

        <div className="mt-5 grid grid-cols-1 gap-5 md:mt-8 md:gap-8 lg:grid-cols-[1.15fr_1fr] lg:gap-14">
          {/* Poza atârnă pe aceeași șină ca piesele de pe prima pagină. */}
          <div className="relative">
            <div aria-hidden className="v-beam absolute -left-[50vw] right-0 top-0 max-lg:-right-[50vw]" />
            <div className="relative pt-11">
              <span aria-hidden className="absolute left-[22%] top-3 h-8 w-px bg-[#59626f]" />
              <span aria-hidden className="absolute right-[22%] top-3 h-8 w-px bg-[#59626f]" />
              <div className="relative aspect-[8/5] overflow-hidden rounded-lg bg-white md:aspect-[4/3]">
                {realImage ? (
                  <Image
                    src={realImage}
                    alt={product.description}
                    fill
                    priority
                    sizes="(min-width: 1024px) 55vw, 100vw"
                    className="object-contain p-5 md:p-10"
                  />
                ) : (
                  <PartPlaceholder locale={locale} />
                )}
              </div>
            </div>
          </div>

          <div>
            <h1 className="v-display text-[clamp(2.1rem,4vw,3.5rem)] leading-[1.02]">{product.description}</h1>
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

            <dl className="mt-5 divide-y divide-(--c-line) border-y border-(--c-line)">
              {specs.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-6 py-2.5 md:py-3.5">
                  <dt className="shrink-0 text-(--c-muted)">{label}</dt>
                  <dd className="text-right font-semibold">{value}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-6 flex flex-wrap items-center gap-x-7 gap-y-4">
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
      </section>

      {product.related.length > 0 ? (
        <section className="mx-auto max-w-7xl px-5 pb-12 sm:px-8 md:pb-28">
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
