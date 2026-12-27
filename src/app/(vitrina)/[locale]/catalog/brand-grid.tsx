import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { brandCut, brandLogo, modelCut, type CarCut } from "@/lib/vitrina/images";
import { catalogHref, type CatalogLocale } from "@/lib/vitrina/i18n";
import { getModelYears, getShowroomData } from "@/lib/vitrina/queries";

/**
 * Mărcile, ca plăcuțe cu emblemă. Cu mouse-ul deasupra, emblema se dă la o parte și
 * în plăcuță intră mașina mărcii cu cele mai multe piese la noi. Marca fără emblemă
 * își arată mașina de la început.
 */
export async function BrandGrid({ locale }: { locale: CatalogLocale }) {
  const [{ brands }, models] = await Promise.all([getShowroomData(locale), getModelYears()]);
  // Modelele vin deja în ordinea numărului de piese: primul găsit e cel mai cerut.
  const cars = new Map<string, CarCut>();
  for (const model of models) {
    const cut = cars.has(model.brandSlug) ? null : modelCut(model.brandSlug, model.slug);
    if (cut) cars.set(model.brandSlug, cut);
  }

  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(5.75rem,1fr))] gap-2 md:grid-cols-5 md:gap-3 lg:grid-cols-6">
      {brands.map((brand) => {
        const logo = brandLogo(brand.slug);
        const car = cars.get(brand.slug) ?? brandCut(brand.slug);
        return (
          <li key={brand.slug}>
            <Link
              href={catalogHref(locale, `/${brand.slug}`)}
              className="v-brand v-press relative flex h-full flex-col items-center justify-end gap-1.5 overflow-hidden rounded-lg bg-white px-1 pb-2.5 pt-3 text-center text-sm font-semibold leading-tight md:gap-3 md:px-3 md:pb-4 md:pt-6 md:text-[1.0625rem]"
            >
              <span className="relative grid h-10 w-full place-items-center md:h-16">
                {logo ? (
                  <Image src={logo} alt="" width={112} height={56} className="v-brand-logo h-9 w-full object-contain md:h-12" />
                ) : null}
                {car ? (
                  <span
                    aria-hidden
                    className={`absolute -inset-x-1 -bottom-1 -top-4 ${logo ? "v-brand-car" : ""}`}
                    style={{ "--face": car.face } as CSSProperties}
                  >
                    <Image src={car.src} alt="" fill sizes="200px" className="object-contain object-bottom" />
                  </span>
                ) : null}
              </span>
              <span className="relative">{brand.name}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
