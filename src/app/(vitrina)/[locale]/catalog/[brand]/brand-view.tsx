import Image from "next/image";
import { notFound, redirect } from "next/navigation";
import { getBrandData, getTypeData } from "@/lib/vitrina/queries";
import { brandLogo, modelCut, modelImage } from "@/lib/vitrina/images";
import type { Metadata } from "next";
import { catalogCopy, catalogHref, localeOf, type CatalogLocale } from "@/lib/vitrina/i18n";
import { brandMeta, carName, carTypeMeta, stockLead, typeTitle } from "@/lib/vitrina/phrases";
import { modelTypeSuffix, pageMetadata, TYPE_INDEX_FROM, typeBrandSuffix } from "@/lib/vitrina/seo";
import { collectionNode } from "@/lib/vitrina/structured-data";
import { JsonLd } from "../json-ld";
import { PageHead } from "../page-head";
import { Lot } from "./lot";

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
      <div className="v-side flex flex-col-reverse gap-x-8 pt-4 md:flex-row md:items-end md:justify-between md:pt-9">
        <div className="min-w-0">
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
            titleHref={type ? catalogHref(locale, `/categorii/${type.slug}`) : undefined}
            car={type ? { name: brand.name, href: catalogHref(locale, `/${brand.slug}`) } : null}
          />
        </div>
        {logo ? (
          <Image
            src={logo}
            alt=""
            width={224}
            height={160}
            loading="eager"
            decoding="sync"
            className="h-9 w-16 shrink-0 object-contain object-left md:h-24 md:w-44 md:object-right"
          />
        ) : null}
      </div>
      <Lot
        locale={locale}
        brand={{ name: brand.name, slug: brand.slug }}
        tip={type?.slug}
        models={models.map((model) => ({
          slug: model.slug,
          name: model.name,
          years: model.years,
          from: model.from,
          to: model.to,
          cut: modelCut(brand.slug, model.slug),
          photo: modelImage(brand.slug, model.slug),
          logo,
        }))}
      />
    </>
  );
}
