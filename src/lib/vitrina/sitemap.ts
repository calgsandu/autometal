import type { MetadataRoute } from "next";
import { catalogHref } from "@/lib/vitrina/i18n";
import { slugify } from "@/lib/vitrina/slug";

type DatedName = { name: string; updatedAt: Date };
type ModelRow = DatedName & { brandName: string };
type ProductRow = { id: string; updatedAt: Date; image?: string | null };

/** Paginile care nu țin de o mașină sau de o piesă. `/cauta` lipsește: e doar un formular. */
const PAGES = ["", "/categorii", "/contacte", "/intrebari", "/confidentialitate", "/termeni"];

export function buildCatalogSitemap(
  siteUrl: string,
  {
    types,
    brands,
    models,
    products,
  }: { types: DatedName[]; brands: DatedName[]; models: ModelRow[]; products: ProductRow[] },
): MetadataRoute.Sitemap {
  const absolute = (path: string) => new URL(path, `${siteUrl.replace(/\/$/, "")}/`).toString();

  /** Aceeași pagină, câte un rând pentru fiecare limbă. */
  const entries = (suffix: string, lastModified?: Date, image?: string | null): MetadataRoute.Sitemap => {
    const ro = absolute(catalogHref("ro", suffix));
    const ru = absolute(catalogHref("ru", suffix));
    return [ro, ru].map((url) => ({
      url,
      ...(lastModified ? { lastModified } : {}),
      alternates: { languages: { ro, ru, "x-default": ro } },
      ...(image ? { images: [absolute(image)] } : {}),
    }));
  };

  return [
    ...PAGES.flatMap((suffix) => entries(suffix)),
    ...types.flatMap((type) => entries(`/categorii/${slugify(type.name)}`, type.updatedAt)),
    ...brands.flatMap((brand) => entries(`/${slugify(brand.name)}`, brand.updatedAt)),
    ...models.flatMap((model) =>
      entries(`/${slugify(model.brandName)}/${slugify(model.name)}`, model.updatedAt),
    ),
    ...products.flatMap((product) => entries(`/piesa/${product.id}`, product.updatedAt, product.image)),
  ];
}
