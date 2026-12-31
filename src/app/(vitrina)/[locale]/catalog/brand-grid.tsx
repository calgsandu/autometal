import { brandCut, brandLogo, modelCut, type CarCut } from "@/lib/vitrina/images";
import { catalogHref, type CatalogLocale } from "@/lib/vitrina/i18n";
import { getModelYears, getShowroomData } from "@/lib/vitrina/queries";
import { BrandStage } from "./brand-stage";

type Listed = { slug: string; name: string; href: string };

/**
 * Mărcile din catalog, fiecare cu emblema și cu mașina ei cea mai cerută. Cu `brands`,
 * doar cele care au piese dintr-o categorie, cu linkul lor.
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
  const [showroom, models] = await Promise.all([getShowroomData(locale), getModelYears()]);
  // Modelele vin deja în ordinea numărului de piese: primul găsit e cel mai cerut.
  const cars = new Map<string, CarCut>();
  for (const model of models) {
    const cut = cars.has(model.brandSlug) ? null : modelCut(model.brandSlug, model.slug);
    if (cut) cars.set(model.brandSlug, cut);
  }
  const items: Listed[] = brands ?? showroom.brands.map(({ slug, name }) => ({ slug, name, href: catalogHref(locale, `/${slug}`) }));
  const stage = items.map(({ slug, name, href }) => ({
    slug,
    name,
    href,
    logo: brandLogo(slug),
    car: cars.get(slug) ?? brandCut(slug),
  }));
  // Cele fără emblemă stau împreună la sfârșit, ca emblemele să rămână un singur șir.
  return <BrandStage title={title} brands={[...stage.filter((brand) => brand.logo), ...stage.filter((brand) => !brand.logo)]} />;
}
