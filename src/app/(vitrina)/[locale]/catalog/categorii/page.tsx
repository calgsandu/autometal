import type { Metadata } from "next";
import { catalogCopy, catalogHref, localeOf } from "@/lib/vitrina/i18n";
import { coverPhoto } from "@/lib/vitrina/images";
import { getPhotoOf } from "@/lib/vitrina/photos";
import { typeTitle } from "@/lib/vitrina/phrases";
import { getShowroomData, getTypeSamples } from "@/lib/vitrina/queries";
import { pageMetadata, TYPE_INDEX_FROM } from "@/lib/vitrina/seo";
import { collectionNode } from "@/lib/vitrina/structured-data";
import { JsonLd } from "../json-ld";
import { typeCutout } from "../main-types";
import { PageHead } from "../page-head";
import { TypeGrid } from "../type-grid";

const suffix = "/categorii";

export const revalidate = 3600;

// Se fac la prima vizită, ca în pagina catalogului.
export function generateStaticParams() {
  return [];
}

type Params = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const locale = await localeOf(params);
  const { categories } = catalogCopy(locale);
  return pageMetadata({
    locale,
    suffix,
    title: `${categories.title} — Autometal`,
    description: categories.description,
  });
}

export default async function CategoriesPage({ params }: Params) {
  const locale = await localeOf(params);
  const { title, description } = catalogCopy(locale).categories;
  const [{ types }, samples, photoOf] = await Promise.all([getShowroomData(locale), getTypeSamples(), getPhotoOf()]);
  // Categoriile cu câteva piese se găsesc la mașina lor și prin căutare.
  const items = types
    .filter((type) => type.count >= TYPE_INDEX_FROM)
    .map((type) => ({
      name: typeTitle(locale, type),
      suffix: `${suffix}/${type.slug}`,
      image: typeCutout(type.sourceName) ?? coverPhoto(samples[type.sourceName] ?? [], photoOf),
    }));

  return (
    <>
      <JsonLd nodes={[collectionNode({ locale, suffix, name: title, description, items })]} />
      <PageHead locale={locale} crumbs={[{ name: title, suffix }]} title={title} />
      <section className="mx-auto max-w-7xl px-5 pb-12 pt-6 sm:px-8 md:pb-28 md:pt-12">
        <TypeGrid
          items={items.map(({ name, image, suffix }) => ({ name, image, href: catalogHref(locale, suffix) }))}
        />
      </section>
    </>
  );
}
