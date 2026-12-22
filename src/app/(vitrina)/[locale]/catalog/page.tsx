import Link from "next/link";
import {
  getModelYears,
  getPartsByCode,
  getShowroomData,
  getVehicleIndex,
} from "@/lib/vitrina/queries";
import { modelImage } from "@/lib/vitrina/images";
import { getPhotoOf } from "@/lib/vitrina/photos";
import { catalogCopy, catalogHref, localeOf } from "@/lib/vitrina/i18n";
import { BrandGrid } from "./brand-grid";
import { Exploded } from "./exploded";
import { Garage, type GarageVehicle } from "./garage";
import { EXPLODED } from "./main-types";
import { Place } from "./place";
import { SHELF_GROUPS } from "./shelf";
import { Strip } from "./strip";
import { VehicleFinder } from "./vehicle-finder";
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
  const [photoOf, { brands, types }, vehicleIndex, picked, modelYears] = await Promise.all([
    getPhotoOf(),
    getShowroomData(locale),
    getVehicleIndex(),
    getPartsByCode(
      [
        ...VEHICLES.flatMap((vehicle) => vehicle.parts.map((part) => part.code)),
        ...SHELF_GROUPS.flatMap((group) => group.codes),
        ...EXPLODED.parts.map((part) => part.code),
      ],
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

  const typeHref = (type: { slug: string }) => catalogHref(locale, `/categorii/${type.slug}`);
  // Doar piese care sunt și acum ale mașinii din poză; fiecare duce la fișa ei.
  const exploded = EXPLODED.parts.flatMap(({ code, slug, name }) => {
    const part = picked.get(code);
    return part?.car === EXPLODED.car ? [{ slug, name: name[locale], href: catalogHref(locale, `/piesa/${part.id}`) }] : [];
  });
  const explodedYears = modelYears.find((model) => `/${model.brandSlug}/${model.slug}` === EXPLODED.path);
  const wall: WallGroup[] = SHELF_GROUPS.flatMap(({ id, at, outline, model, type: sourceName, codes }) => {
    const type = types.find((entry) => entry.sourceName === sourceName);
    const name = model?.name ?? type?.name;
    const parts = codes.flatMap((code) => {
      const part = picked.get(code);
      const image = photoOf({ id: part?.id, code });
      // La grupurile unei mașini, mașina scrie deja în titlu.
      return part && image ? [{ ...part, car: model ? null : part.car, code, image }] : [];
    });
    const href = model ? catalogHref(locale, model.path) : type ? typeHref(type) : null;
    if (!name || !href || !parts.length) return [];
    return [{ id, at, outline, name, parts, href }];
  });

  const thisYear = new Date().getFullYear();
  const years: YearModel[] = modelYears.map((model) => ({
    brand: model.brand,
    name: model.name,
    path: `/${model.brandSlug}/${model.slug}`,
    from: model.from,
    to: model.to,
    photo: modelImage(model.brandSlug, model.slug),
  }));

  return (
    <>
      <section className="v-blue v-studio">
        {vehicles.length > 0 ? <Garage locale={locale} vehicles={vehicles} /> : null}
      </section>

      <section className="bg-white">
        <div className="mx-auto grid max-w-7xl gap-x-10 gap-y-4 px-5 py-8 sm:px-8 md:py-14 lg:grid-cols-[22rem_1fr] lg:items-center">
          <h2 className="v-display text-3xl leading-none md:text-5xl">{copy.garage.otherCar}</h2>
          <VehicleFinder locale={locale} brands={vehicleIndex} />
        </div>
      </section>

      <section id="categorii" className="scroll-mt-16 overflow-clip pt-10 md:pt-24">
        {exploded.length > 0 ? (
          <>
            <h2 className="v-display mb-6 px-5 text-center text-3xl leading-none md:text-5xl">
              <Link href={catalogHref(locale, EXPLODED.path)} className="hover:text-(--c-accent)">
                {EXPLODED.car}
                {explodedYears ? <span className="whitespace-nowrap font-normal"> {explodedYears.from}–{explodedYears.to}</span> : null}
              </Link>
            </h2>
            <Exploded items={exploded} image={EXPLODED.image} label={EXPLODED.car} />
          </>
        ) : null}
        <Strip
          locale={locale}
          label={copy.nav.categories}
          className="mx-auto max-w-7xl pb-11 pt-5 [--arrow-y:calc(1.25rem+max(1.375rem,19px))] md:pb-24 md:pt-8 md:[--arrow-y:calc(2rem+1.375rem)]"
          listClassName="gap-2 px-5 sm:px-8 xl:justify-center"
        >
          {types.slice(0, 8).map((type) => (
            <li key={type.slug} className="shrink-0">
              <Link href={typeHref(type)} className="v-chip">
                {type.name}
              </Link>
            </li>
          ))}
          <li className="shrink-0">
            <Link href={catalogHref(locale, "/categorii")} className="v-chip v-chip-dark">
              {copy.common.allCategories}
            </Link>
          </li>
        </Strip>
      </section>

      <section id="despre" className="v-steel scroll-mt-16 text-white">
        <div aria-hidden className="v-rib" />
        <div className="mx-auto max-w-7xl px-5 pb-7 pt-11 sm:px-8 md:pb-16 md:pt-28">
          <h2 className="v-display text-[clamp(2.2rem,8.2vw,7rem)] leading-none">
            {copy.story.title.map((line) => (
              <span key={line} className="v-write block">
                {line}{" "}
              </span>
            ))}
          </h2>
          <p className="mt-3 max-w-2xl text-lg leading-snug text-white/90 md:mt-6 md:text-3xl">{copy.story.text}</p>
        </div>
        <Wall locale={locale} groups={wall} />
        <div aria-hidden className="v-rib" />
        <div className="mx-auto max-w-7xl px-5 pb-12 pt-10 sm:px-8 md:pb-28 md:pt-20">
          <Years locale={locale} models={years} first={FIRST_YEAR} last={thisYear} initial={thisYear - 20} />
        </div>
        <div aria-hidden className="v-rib" />
      </section>

      <section id="marci" className="mx-auto max-w-7xl scroll-mt-16 px-5 py-11 sm:px-8 md:py-24">
        <h2 className="v-display text-3xl leading-none md:text-6xl">{copy.home.brandsTitle}</h2>
        <div className="mt-5 md:mt-12">
          <BrandGrid brands={brands.map((brand) => ({ ...brand, href: catalogHref(locale, `/${brand.slug}`) }))} />
        </div>
      </section>

      <section id="magazin" className="scroll-mt-16">
        <Place locale={locale} />
      </section>
    </>
  );
}
