"use client";

import { useState } from "react";
import Link from "next/link";
import { catalogCopy, catalogHref, type CatalogLocale } from "@/lib/vitrina/i18n";
import { CarCutout, type CarPicture } from "../car-cut";
import { YearSlider } from "../year-slider";

export type LotModel = CarPicture & {
  slug: string;
  name: string;
  years: string;
  from: number | null;
  to: number | null;
};

/** De la câte modele cu ani cunoscuți are rost cursorul. */
const ENOUGH = 6;

/**
 * Parcarea mărcii: mașinile stau pe podeaua studioului, cele cu mai multe piese în
 * față. Cursorul stinge lumina peste cele care nu sunt din anul ales.
 */
export function Lot({
  locale,
  brand,
  models,
}: {
  locale: CatalogLocale;
  brand: { name: string; slug: string };
  models: LotModel[];
}) {
  const copy = catalogCopy(locale);
  const [year, setYear] = useState<number | null>(null);

  const dated = models.filter((model) => model.from != null && model.to != null);
  const first = Math.min(...dated.map((model) => model.from!));
  const last = Math.max(...dated.map((model) => model.to!));
  const from = (model: LotModel, at: number) => model.from == null || (model.from <= at && model.to! >= at);
  const counts =
    dated.length < ENOUGH
      ? []
      : Array.from({ length: last - first + 1 }, (_, offset) => dated.filter((model) => from(model, first + offset)).length);
  const matching = year == null ? models.length : counts[year - first];

  const car = (model: LotModel, index: number) => {
    const lead = index === 0;
    const dark = year != null && !from(model, year);
    return (
      <li
        key={model.slug}
        className={`transition-opacity duration-500 ${dark ? "opacity-15" : ""} ${
          lead ? "col-span-full lg:col-span-2 lg:row-span-2" : ""
        }`}
      >
        <Link
          // Anul ales merge mai departe: pagina modelului arată doar piesele din el.
          href={catalogHref(locale, `/${brand.slug}/${model.slug}${year == null ? "" : `?an=${year}`}`)}
          className={lead ? "group flex h-full flex-col justify-end" : "group block"}
        >
          {/* Prima mașină umple locul ei: lățimea ei hotărăște cât e de mare. */}
          <div
            className={`v-floor ${lead ? "lg:flex-1" : "v-lights"}`}
            style={{ "--face": model.cut?.face } as React.CSSProperties}
          >
            <CarCutout
              id={`${brand.slug}-${model.slug}`}
              picture={model}
              alt={`${brand.name} ${model.name}`}
              arrive={lead}
              eager={index < 7}
              sizes={lead ? "(min-width: 1024px) 620px, 92vw" : "(min-width: 1024px) 300px, 32vw"}
              className={lead ? "aspect-[16/10] max-md:-mx-1 lg:aspect-auto lg:h-full" : "aspect-[4/3]"}
            />
          </div>
          <p className={`v-display leading-[1.05] ${lead ? "mt-3 text-4xl md:text-6xl" : "mt-2 text-lg md:mt-3 md:text-3xl"}`}>
            <span className="v-link group-hover:bg-[length:100%_2px]">{model.name}</span>
          </p>
          <p className={`mt-1 text-white/75 ${lead ? "text-lg md:text-xl" : "max-md:text-sm"}`}>{model.years}</p>
        </Link>
      </li>
    );
  };

  return (
    <>
      {counts.length > 0 ? (
        <div className="mt-7 grid gap-x-10 gap-y-3 md:mt-10 md:grid-cols-[17rem_1fr] md:items-end">
          <div className="flex items-end justify-between gap-4 md:block">
            <output htmlFor="an" className="v-display block text-5xl leading-[0.85] tabular-nums md:text-7xl">
              {year ?? copy.lot.anyYear}
            </output>
            <div aria-live="polite" className="text-white/85 max-md:text-right md:mt-3 md:min-h-14 md:leading-snug">
              {year == null ? (
                copy.lot.count(models.length)
              ) : (
                <>
                  <span className="block">{matching > 0 ? copy.lot.match(matching) : copy.lot.none}</span>
                  <button type="button" onClick={() => setYear(null)} className="v-link font-semibold bg-[length:100%_2px]!">
                    {copy.lot.reset}
                  </button>
                </>
              )}
            </div>
          </div>
          <YearSlider
            counts={counts}
            first={first}
            year={year ?? Math.round((first + last) / 2)}
            lit={year != null}
            onChange={setYear}
            label={copy.story.yearLabel}
            hint={copy.story.drag}
            className="h-16 md:h-24"
          />
        </div>
      ) : null}
      <ul className="mt-6 grid grid-cols-3 gap-x-3 gap-y-7 md:mt-10 md:gap-x-8 md:gap-y-12 lg:grid-cols-4">
        {models.map(car)}
      </ul>
    </>
  );
}
