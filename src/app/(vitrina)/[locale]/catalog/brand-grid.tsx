import { brandCut, brandLogo, modelCut, type CarCut } from "@/lib/vitrina/images";
import { catalogCopy, catalogHref, type CatalogLocale } from "@/lib/vitrina/i18n";
import { getModelYears, getShowroomData } from "@/lib/vitrina/queries";
import { BrandStage } from "./brand-stage";

/** `count`: câte piese din categorie are marca. */
type Listed = { slug: string; name: string; href: string; count: number };

/**
 * Mărcile din catalog, fiecare cu emblema și cu mașina ei cea mai cerută. Cu `brands`,
 * doar cele care au piese dintr-o categorie, cu linkul și numărul lor de piese.
 */
export async function BrandGrid({
  locale,
  title,
  brands,
}: {
  locale: CatalogLocale;
  title?: string;
  brands?: Listed[];
}) {
  const copy = catalogCopy(locale).common;
  const [showroom, models] = await Promise.all([getShowroomData(locale), getModelYears()]);
  // Modelele vin deja în ordinea numărului de piese: primul găsit e cel mai cerut.
  const cars = new Map<string, CarCut>();
  for (const model of models) {
    const cut = cars.has(model.brandSlug) ? null : modelCut(model.brandSlug, model.slug);
    if (cut) cars.set(model.brandSlug, cut);
  }
  const items =
    brands?.map(({ slug, name, href, count }) => ({ slug, name, href, note: copy.parts(count) })) ??
    showroom.brands.map(({ slug, name, modelCount }) => ({
      slug,
      name,
      href: catalogHref(locale, `/${slug}`),
      note: copy.models(modelCount),
    }));
  return (
    <BrandStage
      title={title}
      noted={brands != null}
      brands={items.map((brand) => ({
        ...brand,
        logo: brandLogo(brand.slug),
        car: cars.get(brand.slug) ?? brandCut(brand.slug),
      }))}
    />
  );
}
