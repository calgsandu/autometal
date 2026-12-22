import type { Metadata } from "next";
import Link from "next/link";
import { catalogCopy, catalogHref } from "@/lib/vitrina/i18n";
import { typeTitle } from "@/lib/vitrina/phrases";
import { getShowroomData } from "@/lib/vitrina/queries";
import { getRequestCatalogLocale } from "@/lib/vitrina/request-locale";
import { pageMetadata } from "@/lib/vitrina/seo";
import { collectionNode } from "@/lib/vitrina/structured-data";
import { PageHead } from "../info-page";
import { JsonLd } from "../json-ld";

const suffix = "/categorii";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestCatalogLocale();
  const { categories } = catalogCopy(locale);
  return pageMetadata({
    locale,
    suffix,
    title: `${categories.title} — Autometal`,
    description: categories.description,
  });
}

export default async function CategoriesPage() {
  const locale = await getRequestCatalogLocale();
  const { categories } = catalogCopy(locale);
  const { types } = await getShowroomData(locale);
  const items = types.map((type) => ({ name: typeTitle(locale, type), suffix: `${suffix}/${type.slug}` }));

  return (
    <>
      <JsonLd
        nodes={[
          collectionNode({ locale, suffix, name: categories.title, description: categories.description, items }),
        ]}
      />
      <PageHead
        locale={locale}
        crumbs={[{ name: categories.title, suffix }]}
        title={categories.title}
        lead={categories.lead}
      />
      <ul className="mx-auto grid max-w-7xl grid-cols-2 gap-2 px-5 pb-14 pt-6 sm:grid-cols-3 sm:px-8 md:gap-3 md:pb-28 md:pt-12 lg:grid-cols-4">
        {items.map((item) => (
          <li key={item.suffix}>
            <Link
              href={catalogHref(locale, item.suffix)}
              className="flex h-full min-h-16 items-center rounded-lg bg-white px-4 py-3 font-semibold leading-tight transition-colors hover:bg-(--c-accent) hover:text-white md:min-h-20 md:px-5 md:text-lg"
            >
              {item.name}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
