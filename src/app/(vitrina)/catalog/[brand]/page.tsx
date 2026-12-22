import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getBrandData, getShowroomData } from "@/lib/vitrina/queries";
import { brandLogo, modelImage } from "@/lib/vitrina/images";
import type { Metadata } from "next";
import { catalogCopy, catalogHref } from "@/lib/vitrina/i18n";
import { brandMeta, carName, stockLead } from "@/lib/vitrina/phrases";
import { getRequestCatalogLocale } from "@/lib/vitrina/request-locale";
import { pageMetadata } from "@/lib/vitrina/seo";
import { collectionNode } from "@/lib/vitrina/structured-data";
import { JsonLd } from "../json-ld";
import { Trail } from "../trail";

export const revalidate = 3600;

export async function generateStaticParams() {
  const { brands } = await getShowroomData("ro");
  return brands.map((brand) => ({ brand: brand.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ brand: string }>;
}): Promise<Metadata> {
  const [{ brand: brandSlug }, locale] = await Promise.all([
    params,
    getRequestCatalogLocale(),
  ]);
  const brand = await getBrandData(brandSlug, locale);
  if (!brand) return {};
  return pageMetadata({
    locale,
    suffix: `/${brandSlug}`,
    ...brandMeta(locale, { car: carName(brand), count: brand.productCount, types: brand.types }),
  });
}

export default async function BrandPage({
  params,
}: {
  params: Promise<{ brand: string }>;
}) {
  const [{ brand: brandSlug }, locale] = await Promise.all([
    params,
    getRequestCatalogLocale(),
  ]);
  const copy = catalogCopy(locale);
  const brand = await getBrandData(brandSlug, locale);
  if (!brand) notFound();

  const suffix = `/${brand.slug}`;
  const logo = brandLogo(brand.slug);
  const lead = stockLead(locale, { car: carName(brand), count: brand.productCount, types: brand.types });

  return (
    <>
      <JsonLd
        nodes={[
          collectionNode({
            locale,
            suffix,
            name: brand.name,
            description: lead,
            items: brand.models.map((model) => ({
              name: carName(brand, model) ?? model.name,
              suffix: `${suffix}/${model.slug}`,
            })),
          }),
        ]}
      />
      <section className="bg-white">
        <div className="mx-auto max-w-7xl px-5 pb-6 pt-20 sm:px-8 md:pb-12 md:pt-32">
          <Trail locale={locale} crumbs={[{ name: brand.name, suffix }]} />
          <div className="mt-3 flex items-center justify-between gap-6">
            <h1 className="v-display min-w-0 text-[clamp(2.3rem,7vw,6rem)] leading-[0.95]">{brand.name}</h1>
            {logo ? (
              <Image src={logo} alt="" width={224} height={160} loading="eager" className="h-14 w-20 shrink-0 object-contain md:h-32 md:w-52" />
            ) : null}
          </div>
          <p className="mt-3 max-w-3xl text-pretty text-lg leading-snug md:mt-5 md:text-2xl">{lead}</p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 pb-12 pt-6 sm:px-8 md:pb-24 md:pt-12">
        <div className="grid grid-cols-3 gap-x-2.5 gap-y-5 md:gap-x-5 md:gap-y-9">
          {brand.models.map((model, index) => {
            const photo = modelImage(brand.slug, model.slug);
            return (
              <Link
                key={model.slug}
                href={catalogHref(locale, `/${brand.slug}/${model.slug}`)}
                className="group flex flex-col"
              >
                <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-white">
                  {photo ? (
                    <Image
                      src={photo}
                      alt={`${brand.name} ${model.name}`}
                      fill
                      sizes="33vw"
                      // Primele rânduri se văd din prima: nu așteaptă așezarea paginii.
                      loading={index < 9 ? "eager" : "lazy"}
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
                  {carName(brand) ? (
                    <p className="mt-1 text-(--c-muted) max-md:text-sm">
                      {model.years ?? copy.common.allYears}
                    </p>
                  ) : null}
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </>
  );
}
