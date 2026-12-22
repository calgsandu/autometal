import type { MetadataRoute } from "next";
import { catalogHref } from "@/lib/vitrina/i18n";
import { modelTypeSuffix } from "@/lib/vitrina/seo";
import { slugify } from "@/lib/vitrina/slug";

type DatedName = { name: string; updatedAt: Date };
type ModelRow = DatedName & { brandName: string };
/** O categorie a unui model cu multe piese, care are pagina ei. */
type ModelTypeRow = ModelRow & { typeName: string };
type ProductRow = { id: string; updatedAt: Date; image?: string | null };

/** Paginile care nu țin de o mașină sau de o piesă. `/cauta` lipsește: e doar un formular. */
const PAGES = ["", "/categorii", "/contacte", "/intrebari", "/confidentialitate", "/termeni"];

export function buildCatalogSitemap(
  siteUrl: string,
  {
    types,
    brands,
    models,
    modelTypes,
    products,
  }: {
    types: DatedName[];
    brands: DatedName[];
    models: ModelRow[];
    modelTypes: ModelTypeRow[];
    products: ProductRow[];
  },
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

  const modelSuffix = (model: ModelRow) => `/${slugify(model.brandName)}/${slugify(model.name)}`;

  return [
    ...PAGES.flatMap((suffix) => entries(suffix)),
    ...types.flatMap((type) => entries(`/categorii/${slugify(type.name)}`, type.updatedAt)),
    ...brands.flatMap((brand) => entries(`/${slugify(brand.name)}`, brand.updatedAt)),
    ...models.flatMap((model) => entries(modelSuffix(model), model.updatedAt)),
    ...modelTypes.flatMap((row) => entries(modelTypeSuffix(modelSuffix(row), slugify(row.typeName)), row.updatedAt)),
    ...products.flatMap((product) => entries(`/piesa/${product.id}`, product.updatedAt, product.image)),
  ];
}
