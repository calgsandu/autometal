import Link from "next/link";
import Image from "next/image";
import {
  getModelYears,
  getPartsByCode,
  getShowroomData,
  getVehicleIndex,
} from "@/lib/vitrina/queries";
import { brandLogo, modelImage } from "@/lib/vitrina/images";
import { getPhotoOf } from "@/lib/vitrina/photos";
import { catalogCopy, catalogHref } from "@/lib/vitrina/i18n";
import { getRequestCatalogLocale } from "@/lib/vitrina/request-locale";
import { Garage, type GarageVehicle } from "./garage";
import { Rail, type RailItem } from "./rail";
import { Place } from "./place";
import { SHELF_GROUPS } from "./shelf";
import { Variants } from "./variants";
import { VehicleFinder } from "./vehicle-finder";
import { VEHICLES } from "./vehicles";
import { Wall, type WallGroup } from "./wall";
import { Years, type YearModel } from "./years";

export const revalidate = 3600;

/** Categoriile de pe șină: numele din baza de date și piesa decupată care le reprezintă. */
const HUNG: { type: string; slug: string }[] = [
  { type: "Panou", slug: "p41711-1w" },
  { type: "Arcă", slug: "p45113-1" },
  { type: "Aripă", slug: "p41723-1d" },
  { type: "Prag", slug: "p14902-1" },
  { type: "Podea", slug: "p13735-1z" },
  { type: "Prag + arcă", slug: "p23536-1" },
  { type: "Scară", slug: "p23522-3" },
  { type: "Jgheab", slug: "p14971-1" },
];

const FIRST_YEAR = 1980;

export default async function CatalogPage() {
  const locale = await getRequestCatalogLocale();
  const copy = catalogCopy(locale);
  const [photoOf, { brands, types }, vehicleIndex, picked, modelYears] = await Promise.all([
    getPhotoOf(),
    getShowroomData(locale),
    getVehicleIndex(),
    getPartsByCode(
      [
        ...VEHICLES.flatMap((vehicle) => vehicle.parts.map((part) => part.code)),
        ...SHELF_GROUPS.flatMap((group) => group.codes),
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

  const searchHref = (query: string) =>
    `${catalogHref(locale, "/cauta")}?q=${encodeURIComponent(query)}`;
  const rail: RailItem[] = HUNG.flatMap(({ type: sourceName, ...item }) => {
    const type = types.find((entry) => entry.sourceName === sourceName);
    return type
      ? [{ ...item, name: type.name, count: copy.common.parts(type.count), href: searchHref(type.name) }]
      : [];
  });
  const wall: WallGroup[] = SHELF_GROUPS.flatMap(({ id, at, outline, model, type: sourceName, codes }) => {
    const type = types.find((entry) => entry.sourceName === sourceName);
    const name = model?.name ?? type?.name;
    const parts = codes.flatMap((code) => {
      const part = picked.get(code);
      const image = photoOf({ id: part?.id, code });
      return part && image ? [{ ...part, code, image }] : [];
    });
    if (!name || !parts.length) return [];
    return [{ id, at, outline, name, parts, href: model ? catalogHref(locale, model.path) : searchHref(name) }];
  });
  const hungNames = new Set(HUNG.map((item) => item.type));
  const otherTypes = types.filter((type) => !hungNames.has(type.sourceName)).slice(0, 18);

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
        {process.env.NODE_ENV === "production" ? (
          <Rail items={rail} label={copy.nav.categories} locale={locale} />
        ) : (
          <Variants items={rail} label={copy.nav.categories} locale={locale} />
        )}
        <div className="mx-auto max-w-7xl px-5 pb-12 pt-6 sm:px-8 md:pb-24 md:pt-8">
          <ul className="flex flex-wrap gap-x-5 gap-y-2.5 md:gap-x-7 md:gap-y-3 md:text-lg">
            {otherTypes.map((type) => (
              <li key={type.slug}>
                <Link
                  href={searchHref(type.name)}
                  className="font-medium underline decoration-(--c-line-strong) decoration-2 underline-offset-4 transition-colors hover:decoration-(--c-accent)"
                >
                  {type.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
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
        <ul className="mt-5 grid grid-cols-[repeat(auto-fill,minmax(5.75rem,1fr))] gap-2 md:mt-12 md:grid-cols-5 md:gap-3 lg:grid-cols-6">
          {brands.map((brand) => {
            const logo = brandLogo(brand.slug);
            return (
              <li key={brand.slug}>
                <Link
                  href={catalogHref(locale, `/${brand.slug}`)}
                  className="flex h-full flex-col items-center justify-end gap-1.5 rounded-lg bg-white px-1 pb-2.5 pt-3 text-center text-sm font-semibold leading-tight md:gap-3 md:px-3 md:pb-4 md:pt-6 md:text-[1.0625rem] transition-[background-color,color] hover:bg-(--c-accent) hover:text-white"
                >
                  {logo ? (
                    <span className="grid h-10 w-full place-items-center rounded-md bg-white md:h-14">
                      <Image src={logo} alt="" width={112} height={56} className="h-9 w-full object-contain md:h-12" />
                    </span>
                  ) : null}
                  {brand.name}
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section id="magazin" className="scroll-mt-16">
        <Place locale={locale} />
      </section>
    </>
  );
}
