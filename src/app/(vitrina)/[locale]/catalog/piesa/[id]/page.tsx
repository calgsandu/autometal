import Link from "next/link";
import { notFound } from "next/navigation";
import { getProductDetails } from "@/lib/vitrina/queries";
import { brandLogo, modelCut, modelImage } from "@/lib/vitrina/images";
import { getPhotoOf } from "@/lib/vitrina/photos";
import { slugify } from "@/lib/vitrina/slug";
import { CarCutout } from "../../car-cut";
import { Name } from "../../name";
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

  const related = new Map(product.related.map((entry) => [entry.id, entry.years ?? ""]));
  const specs: [string, ReactNode][] = [];
  // Prima e mașina principală, care stă deja pe perete.
  if (product.compatibility.length > 1) specs.push([copy.product.compatibility, product.compatibility.slice(1).join("; ")]);
  if (product.notes) specs.push([copy.product.notes, product.notes]);
  // Cine vine din Google direct pe piesă află de aici unde e magazinul; în subsol e adresa firmei.
  specs.push([
    copy.nav.shop,
    <a
      key="magazin"
      href={STORE.mapsUrl}
      target="_blank"
      rel="noopener"
      className="-my-3 inline-block py-3 underline decoration-(--c-line-strong) decoration-2 underline-offset-4 transition-colors hover:decoration-(--c-accent)"
    >
      {copy.shop.address}
    </a>,
  ]);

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
      {/* Planșa cu piesa stă în fața peretelui; pe perete, în dreapta, mașina la care merge. */}
      <section className="grid lg:grid-cols-[var(--side)_minmax(0,1fr)_minmax(0,1fr)_var(--side)] xl:grid-cols-[var(--side)_minmax(0,1.2fr)_minmax(0,1fr)_var(--side)] lg:grid-rows-[auto_1fr_auto]">
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-x-1.5 px-(--side) pt-4 text-(--c-muted) lg:col-start-3 lg:row-start-1 lg:pl-10 xl:pl-14 lg:pr-0 lg:pt-10"
        >
          {crumbs.map(([label, href], index) => (
            <Fragment key={href}>
              {index > 0 ? <span aria-hidden className="text-(--c-faint)">/</span> : null}
              <Link href={href} className="v-link hover:text-(--c-accent)">
                {label}
              </Link>
            </Fragment>
          ))}
        </nav>

        <div
          className={`relative z-10 max-lg:px-(--side) max-lg:pt-3 lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:min-h-[36rem] lg:pt-9 ${realImage ? "lg:pb-[5.4rem]" : "lg:pb-5"} ${realImage || car.cut || car.photo ? "" : "max-lg:hidden"}`}
        >
          {realImage ? (
            <div className="v-board aspect-[6/5] lg:aspect-auto lg:h-full">
              <PartPhoto
                id={product.id}
                src={realImage}
                alt={product.description}
                size={product.size}
                zoomIn={copy.product.zoomIn}
                zoomOut={copy.product.zoomOut}
              />
            </div>
          ) : (
            // Fără poză, locul ei îl ține mașina, ca să se vadă la ce merge.
            <Link href={modelHref} className="group flex h-full items-end">
              <span className="relative block w-full [--sign:56%]">
                {car.cut ? <span aria-hidden className="v-shadow" /> : null}
                <CarCutout id={carId} picture={car} alt={carName} arrive sizes="(min-width: 1024px) 50vw, 94vw" className="aspect-[8/5]" />
              </span>
            </Link>
          )}
        </div>

        <div className="px-(--side) pb-6 pt-5 lg:col-start-3 lg:row-start-2 lg:pb-12 lg:pl-10 xl:pl-14 lg:pr-0 lg:pt-3">
          <h1 className="v-display text-[clamp(1.9rem,3.3vw,3.1rem)] leading-[1.06]">{product.description}</h1>
          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-lg text-(--c-muted) md:mt-6">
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
            <nav aria-label={copy.product.side} className="mt-3 flex gap-7 md:mt-5 md:text-lg">
              {(["left", "right"] as const).map((side) => (
                <Link
                  key={side}
                  href={catalogHref(locale, `/piesa/${side === otherSide.side ? otherSide.id : product.id}`)}
                  aria-current={side === otherSide.side ? undefined : "page"}
                  className="v-tab"
                >
                  {copy.product[side]}
                </Link>
              ))}
            </nav>
          ) : null}

          {product.priceLei != null ? (
            <div className="mt-6">
              <p className="v-display text-5xl leading-none tabular-nums">{copy.common.price(product.priceLei)}</p>
              {product.pairPriceLei != null ? (
                <p className="mt-2 text-(--c-muted)">{copy.product.pairPrice(copy.common.price(product.pairPriceLei))}</p>
              ) : null}
            </div>
          ) : null}

          <dl className="mt-5 grid gap-3 md:mt-7">
            {specs.map(([label, value]) => (
              <div key={label}>
                <dt className="text-(--c-muted)">{label}</dt>
                <dd className="font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="v-painted v-wall-fresh v-blue [--floor:2.6rem] lg:col-span-full lg:row-start-3 lg:grid lg:grid-cols-subgrid">
          <div className="px-(--side) lg:col-start-3 lg:pl-10 xl:pl-14 lg:pr-0">
            <Link href={modelHref} className="group flex items-end justify-between gap-3">
              <span className="block min-w-0 pb-[calc(var(--floor)+1.5rem)] pt-5 lg:pb-[calc(var(--floor)+6.5rem)] lg:pt-9">
                <span className="v-display v-h3 block">
                  <Name>{product.brand.name}</Name> {product.model.name}
                </span>
                <span className="mt-1 block text-white/90 md:text-lg">{product.years ?? copy.common.allYears}</span>
              </span>
              {realImage ? (
                <span className="relative mb-3 -mt-6 block w-[56%] shrink-0 lg:mb-4 lg:w-[45%] xl:w-[52%]">
                  {car.cut ? <span aria-hidden className="v-shadow" /> : null}
                  <CarCutout id={carId} picture={car} eager sizes="(min-width: 1024px) 340px, 56vw" className="aspect-[3/2]" />
                </span>
              ) : null}
            </Link>
          </div>
        </div>

        {/* Pe telefon, butonul de sunat rămâne jos pe ecran cât citești; pe calculator stă pe perete. */}
        <div className="z-20 max-lg:sticky max-lg:bottom-0 max-lg:bg-white max-lg:px-(--side) max-lg:py-3 max-lg:shadow-[0_-10px_24px_rgb(12_28_69/0.12)] lg:col-start-3 lg:row-start-3 lg:mb-[4.6rem] lg:self-end lg:justify-self-start lg:pl-10 xl:pl-14">
          <a href={STORE.phoneHref} className="v-button v-press min-h-14 text-xl max-lg:w-full lg:bg-white lg:text-(--c-deep) lg:hover:bg-[#dfe7fa]">
            <PhoneIcon className="size-[0.9em] lg:text-(--c-accent)" />
            {copy.common.call} {STORE.phone}
          </a>
        </div>
      </section>

      {product.related.length > 0 ? (
        <section className="v-side pb-14 pt-10 md:pb-28 md:pt-20">
          <div className="flex items-end justify-between gap-x-10 gap-y-4 max-md:flex-wrap">
            <h2 className="text-[clamp(1.7rem,2.7vw,2.5rem)] leading-[1.08]">
              {copy.product.otherPartsFor} <Name>{product.brand.name}</Name> {product.model.name}
            </h2>
            <Link href={modelHref} className="v-button v-button-quiet v-press shrink-0">
              {copy.story.all}
            </Link>
          </div>
          <div className="mt-6 md:mt-12">
            <PartSheet
              locale={locale}
              parts={product.related.map((entry) => ({ ...entry, image: photoOf(entry) }))}
              metaOf={(part) => related.get(part.id)}
            />
          </div>
        </section>
      ) : null}
    </>
  );
}
