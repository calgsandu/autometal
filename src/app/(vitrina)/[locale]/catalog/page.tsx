import Form from "next/form";
import Link from "next/link";
import { getModelYears, getPartIndex, getPartsByCode, getShowroomData } from "@/lib/vitrina/queries";
import { modelCut, modelImage } from "@/lib/vitrina/images";
import { getPhotoOf } from "@/lib/vitrina/photos";
import { catalogCopy, catalogHref, localeOf } from "@/lib/vitrina/i18n";
import { typeTitle } from "@/lib/vitrina/phrases";
import { Exploded } from "./exploded";
import { BrandGrid } from "./brand-grid";
import { Front } from "./front";
import type { GarageVehicle } from "./garage";
import { EXPLODED } from "./main-types";
import { Place } from "./place";
import { SHELF_GROUPS } from "./shelf";
import { SearchIcon } from "./search-icon";
import { Strip } from "./strip";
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
  const [photoOf, { types }, index, picked, modelYears] = await Promise.all([
    getPhotoOf(),
    getShowroomData(locale),
    getPartIndex(locale),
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
    cut: modelCut(model.brandSlug, model.slug),
    photo: modelImage(model.brandSlug, model.slug),
    logo: null,
  }));

  return (
    <>
      <Front locale={locale} vehicles={vehicles} index={index} />

      {/* Pe ecranul lat, căutarea după cod stă în antet. */}
      <Form action={catalogHref(locale, "/cauta")} role="search" className="v-side -mt-7 pb-12 md:hidden">
        <label className="flex h-13 items-center gap-3 rounded-lg bg-(--c-surface-2) px-4 focus-within:shadow-[inset_0_0_0_2px_var(--c-accent)]">
          <SearchIcon className="size-5 shrink-0 text-(--c-muted-2)" />
          <span className="sr-only">{copy.search.button}</span>
          <input
            type="search"
            name="q"
            enterKeyHint="search"
            placeholder={copy.search.placeholder}
            className="w-full min-w-0 text-ellipsis bg-transparent outline-none! placeholder:text-(--c-muted-2)"
          />
        </label>
      </Form>

      <section id="categorii" className="scroll-mt-20 overflow-clip pb-14 pt-6 md:pb-28 md:pt-16">
        <h2 className="v-display v-h2 v-side">{copy.home.bodyTitle}</h2>
        {exploded.length > 0 ? <Exploded items={exploded} image={EXPLODED.image} label={EXPLODED.car} /> : null}
        <Strip
          locale={locale}
          label={copy.nav.categories}
          className="mt-4 md:mt-10"
          listClassName="gap-x-7 px-(--side) lg:flex-wrap lg:items-center lg:gap-x-11 lg:gap-y-4"
        >
          {types.slice(0, 8).map((type) => (
            <li key={type.slug} className="shrink-0">
              <Link href={typeHref(type)} className="group inline-flex min-h-11 items-baseline gap-1.5 text-lg font-semibold tracking-[-0.02em] lg:text-[2rem] lg:tracking-[-0.03em]">
                <span className="v-link transition-colors group-hover:text-(--c-accent)">{typeTitle(locale, type)}</span>
                <span className="text-sm font-normal tracking-normal text-(--c-muted) lg:text-lg">{type.count}</span>
              </Link>
            </li>
          ))}
          <li className="shrink-0">
            <Link href={catalogHref(locale, "/categorii")} className="v-button v-button-line v-press">
              {copy.common.allCategories}
            </Link>
          </li>
        </Strip>
      </section>

      <section id="despre" className="scroll-mt-20">
        <Years locale={locale} models={years} first={FIRST_YEAR} last={thisYear} initial={thisYear - 20} />
      </section>

      <Wall locale={locale} groups={wall} />

      <section id="marci" className="scroll-mt-20 pb-14 max-lg:px-(--side) md:pb-32">
        <BrandGrid locale={locale} title={copy.home.brandsTitle} />
      </section>

      <section id="magazin" className="scroll-mt-20 pb-14 md:pb-32">
        <Place locale={locale} />
      </section>
    </>
  );
}
