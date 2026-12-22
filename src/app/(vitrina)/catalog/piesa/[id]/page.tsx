import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getProductDetails } from "@/lib/vitrina/queries";
import { productImage } from "@/lib/vitrina/images";
import { Reveal, StaggerGroup } from "../../motion";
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

  const realImage = productImage(product.code, product.id);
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
      <section className="mx-auto max-w-6xl px-6 pb-16 pt-28 md:pt-32">
        <Reveal>
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-sm text-(--c-muted)">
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
        </Reveal>

        <div className="mt-8 grid grid-cols-1 gap-8 md:mt-10 lg:grid-cols-[1.05fr_1fr] lg:gap-12">
          <Reveal className="relative">
            <div
              className="relative aspect-[4/3] overflow-hidden rounded-[1.25rem] border border-(--c-line) bg-white"
            >
              {realImage ? (
                <Image
                  src={realImage}
                  alt={product.description}
                  fill
                  priority
                  sizes="(min-width: 1024px) 50vw, 100vw"
                  className="object-contain p-6 md:p-10"
                />
              ) : (
                <PartPlaceholder locale={locale} />
              )}
            </div>
          </Reveal>

          <Reveal delay={0.1}>
            <h1 className="text-[1.75rem] font-medium leading-tight tracking-tight md:text-[2.5rem]">
              {product.description}
            </h1>
            <p className="mt-2 text-[15px] text-(--c-muted)">
              {copy.product.code} <span className="font-mono text-(--c-ink)">{product.code ?? "—"}</span>
            </p>
            {product.isLocal ? (
              <p className="mt-1 text-[15px] text-(--c-muted)">{copy.common.local}</p>
            ) : null}

            {product.priceLei != null ? (
              <div className="mt-6">
                <p className="text-[2rem] font-semibold leading-none tracking-tight tabular-nums">
                  {copy.common.price(product.priceLei)}
                </p>
                {product.pairPriceLei != null ? (
                  <p className="mt-2 text-[15px] text-(--c-muted)">
                    {copy.product.pairPrice(copy.common.price(product.pairPriceLei))}
                  </p>
                ) : null}
              </div>
            ) : null}

            <dl className="mt-6 divide-y divide-(--c-line) rounded-[1.25rem] border border-(--c-line) bg-(--c-surface) text-[15px]">
              {specs.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-6 px-5 py-3.5">
                  <dt className="shrink-0 text-(--c-muted)">{label}</dt>
                  <dd className="text-right font-medium">{value}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-8 flex flex-wrap gap-3">
              <a
                href={STORE.phoneHref}
                className="rounded-full bg-(--c-accent) px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-(--c-accent-hover)"
              >
                {copy.common.call} {STORE.phone}
              </a>
              <Link
                href={modelHref}
                className="rounded-full border border-(--c-line-strong) bg-(--c-surface) px-6 py-3 text-sm font-medium transition-colors hover:bg-(--c-hover)"
              >
                {copy.product.allPartsFor(product.model.name)}
              </Link>
            </div>
            <p className="mt-5 text-[15px] text-(--c-muted)">
              {STORE.street}, {STORE.city}.{" "}
              <a
                href={STORE.mapsUrl}
                target="_blank"
                rel="noopener"
                className="whitespace-nowrap font-medium text-(--c-accent) transition-colors hover:text-(--c-accent-hover)"
              >
                {copy.common.directions}
              </a>
            </p>
          </Reveal>
        </div>
      </section>

      {product.related.length > 0 ? (
        <section className="mx-auto max-w-6xl border-t border-(--c-line) px-6 pb-20 pt-12 md:pb-24">
          <Reveal>
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <h2 className="text-[1.375rem] font-medium tracking-tight md:text-2xl">
                {copy.product.otherPartsFor} {product.brand.name} {product.model.name}
              </h2>
              <Link
                href={modelHref}
                className="text-sm font-medium text-(--c-accent) transition-colors hover:text-(--c-accent-hover)"
              >
                {copy.common.all} →
              </Link>
            </div>
          </Reveal>
          <StaggerGroup className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
            {product.related.map((entry) => (
              <PartCard key={entry.id} locale={locale} part={entry} meta={entry.type} />
            ))}
          </StaggerGroup>
        </section>
      ) : null}
    </>
  );
}
