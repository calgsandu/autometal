import Link from "next/link";
import { notFound } from "next/navigation";
import { getProductDetails } from "@/lib/vitrina/queries";
import { brandLogo, modelCut, modelImage } from "@/lib/vitrina/images";
import { getPhotoOf } from "@/lib/vitrina/photos";
import { slugify } from "@/lib/vitrina/slug";
import { CarCutout } from "../../car-cut";
import { PhoneIcon } from "../../phone-icon";
import { PartSheet } from "../../part-card";
import { CopyCode } from "./copy-code";
import { PartPhoto } from "./part-photo";
import type { Metadata } from "next";
import { Fragment, type ReactNode } from "react";
import { STORE } from "@/lib/store";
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

  const photoOf = await getPhotoOf();
  const realImage = photoOf(product);
  const modelHref = catalogHref(locale, `/${product.brand.slug}/${product.model.slug}`);

  const carName = `${product.brand.name} ${product.model.name}`;
  const car = {
    cut: modelCut(product.brand.slug, product.model.slug),
    photo: modelImage(product.brand.slug, product.model.slug),
    logo: brandLogo(product.brand.slug),
  };
  const carId = `${product.brand.slug}-${product.model.slug}`;
  const otherSide = product.otherSide;
  const crumbs = [
    [copy.common.catalog, catalogHref(locale)],
    [product.brand.name, catalogHref(locale, `/${product.brand.slug}`)],
    [product.model.name, modelHref],
    [product.type, `${modelHref}?tip=${encodeURIComponent(slugify(product.typeSource))}`],
  ];

  const related = new Map(product.related.map((entry) => [entry.id, entry.type]));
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
        <div className="mx-auto max-w-7xl px-5 pb-8 pt-18 sm:px-8 md:pb-20 md:pt-28">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-(--c-muted)">
            {crumbs.map(([label, href], index) => (
              <Fragment key={href}>
                {index > 0 ? <span aria-hidden className="text-(--c-faint)">/</span> : null}
                <Link href={href} className="v-link hover:text-(--c-ink)">
                  {label}
                </Link>
              </Fragment>
            ))}
          </nav>

          <div className="mt-4 grid grid-cols-1 gap-6 md:mt-6 lg:grid-cols-[1.2fr_1fr] lg:gap-16">
            {/* Pozele au fundal alb, ca secțiunea: piesa stă direct pe pagină, fără chenar.
                Fără poză, locul ei îl ține mașina, ca să se vadă la ce merge. */}
            {realImage ? (
              <PartPhoto
                id={product.id}
                src={realImage}
                alt={product.description}
                zoomIn={copy.product.zoomIn}
                zoomOut={copy.product.zoomOut}
              />
            ) : (
              <Link href={modelHref} className="group block self-center">
                <CarCutout
                  id={carId}
                  picture={car}
                  alt={carName}
                  arrive
                  sizes="(min-width: 1024px) 55vw, 100vw"
                  className="aspect-[8/5] md:aspect-[4/3]"
                />
              </Link>
            )}

            <div className="lg:self-center">
              <h1 className="v-display text-[clamp(1.95rem,4vw,3.5rem)] leading-[1.02]">{product.description}</h1>
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-lg text-(--c-muted) md:mt-5">
                {product.code ? (
                  <>
                    {copy.product.code}
                    <CopyCode code={product.code} copy={copy.product.copyCode} copied={copy.product.copied} />
                  </>
                ) : null}
                {product.isLocal ? <span>{copy.common.local}</span> : null}
                {realImage ? null : <span>{copy.common.noPhoto}</span>}
              </div>

              {/* Aceeași piesă există pentru ambele părți: clientul o alege pe a lui. */}
              {otherSide ? (
                <nav aria-label={copy.product.side} className="mt-5 inline-flex rounded-lg bg-(--c-hover) p-1 md:mt-7">
                  {(["left", "right"] as const).map((side) =>
                    side === otherSide.side ? (
                      <Link
                        key={side}
                        href={catalogHref(locale, `/piesa/${otherSide.id}`)}
                        className="v-press rounded-md px-5 py-2.5 font-semibold text-(--c-muted) hover:text-(--c-ink) md:text-lg"
                      >
                        {copy.product[side]}
                      </Link>
                    ) : (
                      <span
                        key={side}
                        aria-current="page"
                        className="rounded-md bg-(--c-ink) px-5 py-2.5 font-semibold text-white md:text-lg"
                      >
                        {copy.product[side]}
                      </span>
                    ),
                  )}
                </nav>
              ) : null}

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

              <Link href={modelHref} className="group mt-5 flex items-center gap-4 md:mt-8 md:gap-6">
                {realImage ? (
                  <CarCutout id={carId} picture={car} eager sizes="224px" className="aspect-[3/2] w-36 shrink-0 md:w-56" />
                ) : null}
                <span>
                  <span className="v-display block text-2xl leading-[1.05] transition-colors group-hover:text-(--c-accent) md:text-3xl">
                    {carName}
                  </span>
                  <span className="mt-1 block text-(--c-muted) md:text-lg">{product.years ?? copy.common.allYears}</span>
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

              {/* Pe telefon, butonul de sunat rămâne jos pe ecran cât citești despre piesă. */}
              <div className="z-20 mt-6 flex flex-wrap items-center gap-x-7 gap-y-3 bg-white max-md:sticky max-md:bottom-0 max-md:-mx-5 max-md:px-5 max-md:py-3 max-md:shadow-[0_-10px_24px_rgb(12_28_69/0.12)] md:mt-9">
                <a
                  href={STORE.phoneHref}
                  className="v-display v-press flex items-center justify-center gap-3 whitespace-nowrap rounded-lg bg-(--c-accent) px-5 py-3.5 text-xl leading-none text-white hover:bg-(--c-accent-hover) max-md:w-full md:px-7 md:py-5 md:text-3xl"
                >
                  <PhoneIcon className="size-[0.9em]" />
                  {copy.common.call} {STORE.phone}
                </a>
                <a
                  href={STORE.mapsUrl}
                  target="_blank"
                  rel="noopener"
                  className="font-semibold underline decoration-(--c-line-strong) decoration-2 underline-offset-4 transition-colors hover:decoration-(--c-accent) max-md:hidden"
                >
                  {copy.shop.address}
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {product.related.length > 0 ? (
        <section className="v-steel text-white">
          <div aria-hidden className="v-rib" />
          <div className="mx-auto max-w-7xl px-5 pb-12 pt-9 sm:px-8 md:pb-28 md:pt-20">
            <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
              <h2 className="v-display max-w-3xl text-[2rem] leading-none md:text-6xl">
                {copy.product.otherPartsFor} {carName}
              </h2>
              <Link
                href={modelHref}
                className="v-press rounded-lg bg-white/12 px-4 py-2.5 font-semibold hover:bg-white/20 md:px-5 md:py-3 md:text-lg"
              >
                {copy.story.all}
              </Link>
            </div>
            <div className="mt-5 text-(--c-ink) md:mt-10">
              <PartSheet
                locale={locale}
                parts={product.related.map((entry) => ({ ...entry, image: photoOf(entry) }))}
                metaOf={(part) => related.get(part.id)}
              />
            </div>
          </div>
        </section>
      ) : null}
    </>
  );
}
