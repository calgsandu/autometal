import Link from "next/link";
import { getModelYears, getPartIndex, getPartsByCode, getShowroomData } from "@/lib/vitrina/queries";
import { modelCut, modelImage } from "@/lib/vitrina/images";
import { catalogCopy, catalogHref, localeOf } from "@/lib/vitrina/i18n";
import { typeTitle } from "@/lib/vitrina/phrases";
import { Exploded } from "./exploded";
import { BrandGrid } from "./brand-grid";
import { Front } from "./front";
import type { GarageVehicle } from "./garage";
import { EXPLODED } from "./main-types";
import { Place } from "./place";
import { SHELF_GROUPS } from "./shelf";
import { VEHICLES } from "./vehicles";
import { Wall, type WallGroup } from "./wall";
import { Years, type YearModel } from "./years";

export const revalidate = 3600;

// Paginile se fac la prima vizită și rămân gata făcute până la o schimbare din CRM
// (`revalidateVitrina`). Nu la build: acolo pozele încărcate din CRM nu se pot citi.
export function generateStaticParams() {
  return [];
}

const FIRST_YEAR = 1980;

export default async function CatalogPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await localeOf(params);
  const copy = catalogCopy(locale);
  const [{ types }, index, picked, modelYears] = await Promise.all([
    getShowroomData(locale),
    getPartIndex(locale),
    getPartsByCode(
      [...VEHICLES, EXPLODED].flatMap(({ parts }) => parts.map((part) => part.code)),
      locale,
    ),
    getModelYears(),
  ]);

  // O piesă scoasă din catalog dispare și din scenă; o mașină fără piese la fel.
  const vehicles: GarageVehicle[] = VEHICLES.map((vehicle) => ({
    ...vehicle,
    parts: vehicle.parts.flatMap((part) => {
      const product = picked.get(part.code);
      return product ? [{ ...part, ...product }] : [];
    }),
  })).filter((vehicle) => vehicle.parts.length > 0);

  // Doar piese care sunt și acum ale mașinii din poză; fiecare duce la fișa ei.
  const exploded = EXPLODED.parts.flatMap(({ code, slug, name }) => {
    const part = picked.get(code);
    return part?.car === EXPLODED.car ? [{ slug, name: name[locale], href: catalogHref(locale, `/piesa/${part.id}`) }] : [];
  });
  const thisYear = new Date().getFullYear();
  const years: YearModel[] = modelYears.map((model) => ({
    brand: model.brand,
    name: model.name,
    path: `/${model.brandSlug}/${model.slug}`,
    from: model.from,
    to: model.to,
    cut: modelCut(model.brandSlug, model.slug),
    photo: modelImage(model.brandSlug, model.slug),
    logo: null,
  }));

  // Un model sau o categorie scoasă din catalog nu mai are etichetă pe raft.
  const wall: WallGroup[] = SHELF_GROUPS.flatMap(({ id, at, outline, model, type: sourceName }) => {
    const type = types.find((entry) => entry.sourceName === sourceName);
    if (type) return [{ id, at, outline, name: typeTitle(locale, type), href: catalogHref(locale, `/categorii/${type.slug}`) }];
    return model && years.some(({ path }) => path === model.path)
      ? [{ id, at, outline, name: model.name, href: catalogHref(locale, model.path) }]
      : [];
  });

  return (
    <>
      <Front locale={locale} vehicles={vehicles} index={index} />

      <section id="categorii" className="scroll-mt-20 overflow-clip pb-14 pt-6 md:pb-28 md:pt-16">
        <h2 className="v-display v-h2 v-side">{copy.home.bodyTitle}</h2>
        {exploded.length > 0 ? <Exploded items={exploded} image={EXPLODED.image} label={EXPLODED.car} /> : null}
        <p className="v-side mt-2 text-center md:mt-6">
          <Link href={catalogHref(locale, "/categorii")} className="v-button v-button-line v-press">
            {copy.common.allCategories}
          </Link>
        </p>
      </section>

      <section id="despre" className="scroll-mt-20">
        <Years locale={locale} models={years} first={FIRST_YEAR} last={thisYear} initial={thisYear - 20} />
      </section>

      {wall.length > 0 ? <Wall locale={locale} groups={wall} /> : null}

      <section id="marci" className="scroll-mt-20 pb-14 max-lg:px-(--side) md:pb-32">
        <BrandGrid locale={locale} title={copy.home.brandsTitle} />
      </section>

      <section id="magazin" className="scroll-mt-20 pb-14 md:pb-32">
        <Place locale={locale} />
      </section>
    </>
  );
}
