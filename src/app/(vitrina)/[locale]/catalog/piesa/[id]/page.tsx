import Link from "next/link";
import { notFound } from "next/navigation";
import { getProductDetails, type ProductDetails } from "@/lib/vitrina/queries";
import { photosFirst } from "@/lib/vitrina/images";
import { getPhotoOf } from "@/lib/vitrina/photos";
import { slugify } from "@/lib/vitrina/slug";
import type { Metadata } from "next";
import { STORE } from "@/lib/store";
import { catalogCopy, catalogHref, localeOf, type CatalogLocale } from "@/lib/vitrina/i18n";
import { carName, partMeta, partName } from "@/lib/vitrina/phrases";
import { modelTypeSuffix, pageMetadata } from "@/lib/vitrina/seo";
import { partNodes } from "@/lib/vitrina/structured-data";
import { JsonLd } from "../../json-ld";
import { PhoneIcon } from "../../phone-icon";
import { PartSheet } from "../../part-card";
import { Trail } from "../../trail";
import { CopyCode } from "./copy-code";
import { PartPhoto } from "./part-photo";

export const revalidate = 3600;

// Se fac la prima vizită, ca în pagina catalogului.
export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ locale: string; id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ id }, locale] = await Promise.all([params, localeOf(params)]);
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

export default async function ProductPage({ params }: Props) {
  const [{ id }, locale] = await Promise.all([params, localeOf(params)]);
  const copy = catalogCopy(locale);
  const product = await getProductDetails(id, locale);
  if (!product) notFound();

  const photoOf = await getPhotoOf();
  const image = photoOf(product);
  const modelSuffix = `/${product.brand.slug}/${product.model.slug}`;
  const modelHref = catalogHref(locale, modelSuffix);
  const car = carName(product.brand, product.model);
  const suffix = `/piesa/${product.id}`;
  const words = describe(product, locale);
  const otherSide = product.otherSide;
  // Fără poză, textul ocupă ambele coloane: piesa în stânga, prețul și magazinul în dreapta.
  const right = "lg:col-start-3 lg:pl-10 xl:pl-14 lg:pr-0";
  const column = image ? right : "lg:col-start-2 lg:col-span-2 lg:px-0";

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
          image,
          priceLei: product.priceLei,
        })}
      />
      {/* Planșa cu piesa stă în fața peretelui; pe perete, în dreapta, mașinile la care merge. */}
      <section className="grid lg:grid-cols-[var(--side)_minmax(0,1fr)_minmax(0,1fr)_var(--side)] xl:grid-cols-[var(--side)_minmax(0,1.2fr)_minmax(0,1fr)_var(--side)] lg:grid-rows-[auto_1fr_auto]">
        <Trail
          locale={locale}
          crumbs={[
            { name: product.brand.name, suffix: `/${product.brand.slug}` },
            { name: product.model.name, suffix: modelSuffix },
            { name: product.type, suffix: modelTypeSuffix(modelSuffix, slugify(product.typeSource)) },
            { name: product.description, suffix },
          ]}
          className={`px-(--side) pt-4 lg:row-start-1 lg:pt-10 ${column}`}
        />

        {image ? (
          <div className="relative z-10 max-lg:px-(--side) max-lg:pt-3 lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:min-h-[36rem] lg:pb-[5.4rem] lg:pt-9">
            <div className="v-board aspect-[6/5] lg:aspect-auto lg:h-full">
              <PartPhoto
                id={product.id}
                src={image}
                alt={product.description}
                size={product.size}
                zoomIn={copy.product.zoomIn}
                zoomOut={copy.product.zoomOut}
              />
            </div>
          </div>
        ) : null}

        <div className={`px-(--side) pb-6 pt-5 lg:row-start-2 lg:pb-12 lg:pt-3 ${column} ${image ? "" : "lg:grid lg:grid-cols-subgrid"}`}>
          <div>
            <h1 className={`v-display leading-[1.06] ${image ? "text-[clamp(1.9rem,3.3vw,3.1rem)]" : "v-h2 max-w-[22ch]"}`}>
              {product.description}
            </h1>
            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-lg text-(--c-muted) md:mt-6">
              {product.code ? (
                <>
                  {copy.product.code}
                  <CopyCode code={product.code} copy={copy.product.copyCode} copied={copy.product.copied} />
                </>
              ) : null}
              {product.isLocal ? <span>{copy.common.local}</span> : null}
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
          </div>

          <div className={image ? undefined : "lg:self-end lg:pl-10 xl:pl-14"}>
            {product.priceLei != null ? (
              <div className="mt-6">
                <p className="v-display text-5xl leading-none tabular-nums">{copy.common.price(product.priceLei)}</p>
                {product.pairPriceLei != null ? (
                  <p className="mt-2 text-(--c-muted)">{copy.product.pairPrice(copy.common.price(product.pairPriceLei))}</p>
                ) : null}
              </div>
            ) : (
              <p className="mt-5 md:mt-7 md:text-lg">{copy.product.askPrice}</p>
            )}

            <dl className="mt-4 grid gap-3 md:mt-6">
              {product.notes ? (
                <div>
                  <dt className="text-(--c-muted)">{copy.product.notes}</dt>
                  <dd className="font-semibold">{product.notes}</dd>
                </div>
              ) : null}
              {/* Cine vine din Google direct pe piesă află de aici unde e magazinul; în subsol e adresa firmei. */}
              <div>
                <dt className="sr-only">{copy.nav.shop}</dt>
                <dd className="font-semibold">
                  <a
                    href={STORE.mapsUrl}
                    target="_blank"
                    rel="noopener"
                    className="-my-3 inline-block py-3 underline decoration-(--c-line-strong) decoration-2 underline-offset-4 transition-colors hover:decoration-(--c-accent)"
                  >
                    {copy.shop.address}
                  </a>
                </dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="v-painted v-wall-fresh v-blue [--floor:2.6rem] lg:col-span-full lg:row-start-3 lg:grid lg:min-h-[12rem] lg:grid-cols-subgrid">
          <div
            className={`px-(--side) pb-[calc(var(--floor)+1.6rem)] pt-5 lg:pt-9 ${image ? `lg:pb-[calc(var(--floor)+7rem)] ${right}` : "lg:col-start-2 lg:px-0 lg:pb-[calc(var(--floor)+2.2rem)]"}`}
          >
            {product.cars.length > 0 ? (
              <>
                <h2 className="text-base font-medium tracking-normal text-white/90 md:text-lg">{copy.product.compatibility}</h2>
                <ul className="mt-1.5 grid gap-1 md:mt-3 md:gap-2.5">
                  {product.cars.map((entry) => (
                    <li key={`${entry.name}, ${entry.years}`}>
                      <Link
                        href={catalogHref(locale, `/${entry.brandSlug}/${entry.modelSlug}`)}
                        className="group flex w-fit flex-wrap items-baseline gap-x-3 py-1"
                      >
                        <span className="v-display v-h3 v-link">{entry.name}</span>
                        {entry.years ? <span className="text-white/90 md:text-lg">{entry.years}</span> : null}
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </div>
        </div>

        {/* Pe telefon, butonul de sunat rămâne jos pe ecran cât citești; pe calculator stă pe perete. */}
        <div
          className={`z-20 max-lg:sticky max-lg:bottom-0 max-lg:bg-white max-lg:px-(--side) max-lg:py-3 max-lg:shadow-[0_-10px_24px_rgb(12_28_69/0.12)] lg:row-start-3 lg:mb-[4.6rem] lg:self-end lg:justify-self-start ${right}`}
        >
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
              {car ? `${copy.product.otherPartsFor} ${product.model.name}` : copy.product.related}
            </h2>
            <Link href={modelHref} className="v-button v-button-quiet v-press shrink-0">
              {copy.story.all}
            </Link>
          </div>
          <div className="mt-6 md:mt-12">
            <PartSheet
              locale={locale}
              parts={product.related.toSorted(photosFirst(photoOf)).map((entry) => ({
                ...entry,
                image: photoOf(entry),
                // Anii se scriu doar când sunt alții decât ai piesei de sus.
                meta: entry.years === product.years ? null : entry.years,
              }))}
              limit={4}
            />
          </div>
        </section>
      ) : null}
    </>
  );
}
