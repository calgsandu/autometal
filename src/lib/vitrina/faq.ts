import type { CatalogLocale } from "@/lib/vitrina/i18n";
import { faqItems } from "@/lib/vitrina/info";
import { UNIVERSAL_BRAND } from "@/lib/vitrina/phrases";
import { getShowroomData, getVehicleIndex, SHOW_PRICES } from "@/lib/vitrina/queries";
import { listTypes } from "@/lib/vitrina/type-names";

/** Întrebările frecvente cu cifrele de azi din catalog; le folosesc pagina și llms.txt. */
export async function getFaq(locale: CatalogLocale) {
  const [{ totals, brands, types }, vehicles] = await Promise.all([getShowroomData(locale), getVehicleIndex()]);
  const isCar = (brand: { slug: string }) => brand.slug !== UNIVERSAL_BRAND;
  return faqItems(locale, {
    products: totals.products,
    models: vehicles.filter(isCar).reduce((sum, brand) => sum + brand.models.length, 0),
    brands: brands.filter(isCar).slice(0, 5).map((brand) => brand.name),
    types: listTypes(types.map((type) => type.sourceName), locale),
    pricesShown: SHOW_PRICES,
  });
}
