import Link from "next/link";
import Image from "next/image";
import { notFound, redirect } from "next/navigation";
import { getBrandData, getTypeData } from "@/lib/vitrina/queries";
import { brandLogo, modelImage } from "@/lib/vitrina/images";
import type { Metadata } from "next";
import { catalogCopy, catalogHref, localeOf, type CatalogLocale } from "@/lib/vitrina/i18n";
import { brandMeta, carName, carTypeMeta, stockLead, typeTitle } from "@/lib/vitrina/phrases";
import { modelTypeSuffix, pageMetadata, TYPE_INDEX_FROM, typeBrandSuffix } from "@/lib/vitrina/seo";
import { collectionNode } from "@/lib/vitrina/structured-data";
import { JsonLd } from "../json-ld";
import { PageHead } from "../page-head";

/** Cu `tip`, marca arată doar modelele care au piese din categoria aceea. */
type Params = Promise<{ locale: string; brand: string; tip?: string }>;

async function load(brandSlug: string, tip: string | undefined, locale: CatalogLocale) {
  const [brand, type] = await Promise.all([
    getBrandData(brandSlug, locale),
    tip ? getTypeData(tip, locale) : null,
  ]);
  if (!brand) return null;
  const chosen = type?.brands.find((entry) => entry.slug === brand.slug);
  const suffix = `/${brand.slug}`;
  if (!type || !chosen) return { brand, models: brand.models, type: null, suffix };
  const slugs = new Set(chosen.models.map((model) => model.slug));
  return {
    brand,
    models: brand.models.filter((model) => slugs.has(model.slug)),
    type: { name: typeTitle(locale, type), slug: type.slug, count: chosen.count },
    suffix: typeBrandSuffix(type.slug, brand.slug),
  };
}

export async function brandMetadata(params: Params): Promise<Metadata> {
  const [{ brand: brandSlug, tip }, locale] = await Promise.all([params, localeOf(params)]);
  const data = await load(brandSlug, tip, locale);
  if (!data) return {};
  const { brand, type, suffix } = data;
  const words = type
    ? carTypeMeta(locale, { type: type.name, car: brand.name, count: type.count })
    : brandMeta(locale, { car: carName(brand), count: brand.productCount, types: brand.types });
  return pageMetadata({ locale, suffix, ...words, index: !type || type.count >= TYPE_INDEX_FROM });
}

export async function BrandView({ params }: { params: Params }) {
  const [{ brand: brandSlug, tip }, locale] = await Promise.all([params, localeOf(params)]);
  const data = await load(brandSlug, tip, locale);
  if (!data) notFound();
  // O categorie rămasă fără piese la marca asta duce la marcă, nu la o pagină goală.
  if (tip && !data.type) redirect(catalogHref(locale, data.suffix));

  const { brand, models, type, suffix } = data;
  const logo = brandLogo(brand.slug);
  const modelSuffix = (slug: string) =>
    type ? modelTypeSuffix(`/${brand.slug}/${slug}`, type.slug) : `/${brand.slug}/${slug}`;

  return (
    <>
      <JsonLd
        nodes={[
          collectionNode({
            locale,
            suffix,
            name: type ? `${type.name} ${brand.name}` : brand.name,
            description: stockLead(locale, { car: carName(brand), count: brand.productCount, types: brand.types }),
            items: models.map((model) => ({
              name: carName(brand, model) ?? model.name,
              suffix: modelSuffix(model.slug),
            })),
          }),
        ]}
      />
      <PageHead
        locale={locale}
        crumbs={
          type
            ? [
                { name: catalogCopy(locale).categories.title, suffix: "/categorii" },
                { name: type.name, suffix: `/categorii/${type.slug}` },
                { name: brand.name, suffix },
              ]
            : [{ name: brand.name, suffix }]
        }
        title={type?.name ?? brand.name}
        car={type ? { name: brand.name, href: catalogHref(locale, `/${brand.slug}`) } : null}
        picture={
          logo ? (
            <Image
              src={logo}
              alt=""
              width={224}
              height={160}
              loading="eager"
              decoding="sync"
              className="h-16 w-24 justify-self-end object-contain md:h-36 md:w-56"
            />
          ) : null
        }
      />

      <section className="mx-auto max-w-7xl px-5 pb-12 pt-6 sm:px-8 md:pb-24 md:pt-12">
        <div className="grid grid-cols-3 gap-x-2.5 gap-y-5 md:gap-x-5 md:gap-y-9">
          {models.map((model, index) => {
            const photo = modelImage(brand.slug, model.slug);
            return (
              <Link key={model.slug} href={catalogHref(locale, modelSuffix(model.slug))} className="group flex flex-col">
                <div className={`relative aspect-[4/3] overflow-hidden rounded-lg ${photo ? "bg-[#b3b1b1]" : "bg-white"}`}>
                  {photo ? (
                    <Image
                      src={photo}
                      alt={`${brand.name} ${model.name}`}
                      fill
                      sizes="33vw"
                      // Primele rânduri se văd din prima: nu așteaptă așezarea paginii și,
                      // dacă sunt deja în browser, se pictează odată cu ea, fără o clipă goală.
                      loading={index < 9 ? "eager" : "lazy"}
                      decoding={index < 9 ? "sync" : "async"}
                      className="object-cover"
                    />
                  ) : (
                    <div className="absolute inset-0 grid place-items-center">
                      {logo ? (
                        <Image
                          src={logo}
                          alt=""
                          width={96}
                          height={64}
                          className="h-8 w-auto object-contain opacity-20 grayscale md:h-12"
                        />
                      ) : null}
                    </div>
                  )}
                </div>
                <div className="pt-2 md:pt-3">
                  <p className="v-display text-lg leading-[1.05] transition-colors group-hover:text-(--c-accent) md:text-3xl">
                    {model.name}
                  </p>
                  {model.years ? <p className="mt-1 text-(--c-muted) max-md:text-sm">{model.years}</p> : null}
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </>
  );
}
