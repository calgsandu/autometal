import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getBrandData } from "@/lib/vitrina/queries";
import { brandLogo, modelCut, modelImage } from "@/lib/vitrina/images";
import { Name } from "../name";
import { Lot } from "./lot";
import type { Metadata } from "next";
import { catalogCopy, catalogHref, localeOf } from "@/lib/vitrina/i18n";

export const revalidate = 3600;

// Se fac la prima vizită, ca în pagina catalogului.
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; brand: string }>;
}): Promise<Metadata> {
  const [{ brand: brandSlug }, locale] = await Promise.all([
    params,
    localeOf(params),
  ]);
  const brand = await getBrandData(brandSlug, locale);
  if (!brand) return {};
  const suffix = `/${brandSlug}`;
  return {
    title: locale === "ru" ? `${brand.name}: кузовные детали — Autometal` : `${brand.name}: piese de caroserie — Autometal`,
    description: catalogCopy(locale).metadata.carDescription(brand.name),
    alternates: {
      canonical: catalogHref(locale, suffix),
      languages: { ro: catalogHref("ro", suffix), ru: catalogHref("ru", suffix) },
    },
  };
}

export default async function BrandPage({
  params,
}: {
  params: Promise<{ locale: string; brand: string }>;
}) {
  const [{ brand: brandSlug }, locale] = await Promise.all([
    params,
    localeOf(params),
  ]);
  const copy = catalogCopy(locale);
  const brand = await getBrandData(brandSlug, locale);
  if (!brand || brand.models.length === 0) notFound();

  const logo = brandLogo(brand.slug);

  return (
    <>
      <div className="v-side grid grid-cols-[1fr_auto] items-center gap-x-6 pt-4 md:pt-9">
        <nav aria-label="Breadcrumb" className="text-(--c-muted)">
          <Link href={catalogHref(locale)} className="v-link hover:text-(--c-accent)">
            {copy.common.catalog}
          </Link>
        </nav>
        {logo ? (
          <Image
            src={logo}
            alt=""
            width={224}
            height={160}
            loading="eager"
            decoding="sync"
            className="h-10 w-20 object-contain object-right md:row-span-2 md:h-24 md:w-44 md:self-end"
          />
        ) : null}
        <h1 className="v-display v-h1 col-start-1 max-md:col-span-2 md:mt-2">
          <Name>{brand.name}</Name>
        </h1>
      </div>
      <Lot
        locale={locale}
        brand={{ name: brand.name, slug: brand.slug }}
        models={brand.models.map((model) => ({
          slug: model.slug,
          name: model.name,
          years: model.years ?? copy.common.allYears,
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
