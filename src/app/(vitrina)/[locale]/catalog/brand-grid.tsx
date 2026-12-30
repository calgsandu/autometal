import { brandCut, brandLogo, modelCut, type CarCut } from "@/lib/vitrina/images";
import type { CatalogLocale } from "@/lib/vitrina/i18n";
import { getModelYears, getShowroomData } from "@/lib/vitrina/queries";
import { BrandStage } from "./brand-stage";

/** Mărcile din catalog, fiecare cu emblema și cu mașina ei cea mai cerută. */
export async function BrandGrid({ locale, title }: { locale: CatalogLocale; title?: string }) {
  const [{ brands }, models] = await Promise.all([getShowroomData(locale), getModelYears()]);
  // Modelele vin deja în ordinea numărului de piese: primul găsit e cel mai cerut.
  const cars = new Map<string, CarCut>();
  for (const model of models) {
    const cut = cars.has(model.brandSlug) ? null : modelCut(model.brandSlug, model.slug);
    if (cut) cars.set(model.brandSlug, cut);
  }
  return (
    <BrandStage
      locale={locale}
      title={title}
      brands={brands.map((brand) => ({
        slug: brand.slug,
        name: brand.name,
        models: brand.modelCount,
        logo: brandLogo(brand.slug),
        car: cars.get(brand.slug) ?? brandCut(brand.slug),
      }))}
    />
  );
}
