import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getBrandData } from "@/lib/vitrina/queries";
import { brandLogo, modelCut, modelImage } from "@/lib/vitrina/images";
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
    <section className="v-blue v-studio text-white">
      <div className="mx-auto max-w-7xl px-5 pb-14 pt-20 sm:px-8 md:pb-28 md:pt-28">
        <nav aria-label="Breadcrumb" className="text-white/75">
          <Link href={catalogHref(locale)} className="v-link hover:text-white">
            {copy.common.catalog}
          </Link>
        </nav>
        <div className="mt-2 flex items-center justify-between gap-6">
          <h1 className="v-display min-w-0 text-[clamp(2.6rem,9vw,7.25rem)] leading-[0.92]">{brand.name}</h1>
          {logo ? (
            <span className="grid h-14 w-20 shrink-0 place-items-center rounded-lg bg-white p-2.5 md:h-28 md:w-40 md:p-5">
              <Image src={logo} alt="" width={224} height={160} loading="eager" decoding="sync" className="size-full object-contain" />
            </span>
          ) : null}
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
      </div>
    </section>
  );
}
