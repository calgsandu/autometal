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

/** Câte mașini stau în față, pe perete; celelalte vin sub ele, pe rânduri. */
const FRONT = 3;

/** Coloanele din față pentru una, două sau trei mașini; cea mare e mereu a mărcii. */
const ROWS = ["mx-auto max-w-[44rem]", "grid-cols-[1.4fr_1fr]", "grid-cols-[1fr_1.55fr_1fr]"];

/**
 * Parcarea mărcii: în fața peretelui stau mașinile cu cele mai multe piese, restul în
 * locurile lor de parcare. Cursorul le stinge pe cele care nu sunt din anul ales.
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
    const front = index < FRONT;
    const dark = year != null && !from(model, year);
    return (
      <li
        key={model.slug}
        // Cea mai cerută stă la mijloc, între celelalte două.
        className={`transition-opacity duration-500 ${dark ? "opacity-20" : ""} ${front && index === 1 && models.length >= FRONT ? "-order-1" : ""}`}
      >
        <Link
          // Anul ales merge mai departe: pagina modelului arată doar piesele din el.
          href={catalogHref(locale, `/${brand.slug}/${model.slug}${year == null ? "" : `?an=${year}`}`)}
          className="group block"
        >
          <span className={`block ${front ? "relative" : "v-bay"}`}>
            {model.cut ? <span aria-hidden className="v-shadow" /> : null}
            <CarCutout
              id={`${brand.slug}-${model.slug}`}
              picture={model}
              alt={`${brand.name} ${model.name}`}
              arrive={lead}
              eager={index < 7}
              sizes={lead ? "(min-width: 768px) 44vw, 46vw" : front ? "(min-width: 768px) 26vw, 30vw" : "(min-width: 1024px) 300px, 32vw"}
              className={lead ? "aspect-[16/10]" : front ? "aspect-[4/3]" : "mx-[6%] aspect-[4/3]"}
            />
          </span>
          <span className={`block leading-tight ${front ? "h-[4.75rem] pt-4 md:h-[6.5rem] md:pt-7" : "pt-2 md:pt-3"}`}>
            <span
              className={`block font-semibold tracking-[-0.02em] transition-colors group-hover:text-(--c-accent) ${lead ? "md:text-3xl md:leading-none" : "md:text-xl md:leading-tight"}`}
            >
              {model.name}
            </span>
            <span className="mt-0.5 block text-sm text-(--c-muted) md:mt-1 md:text-base">{model.years}</span>
          </span>
        </Link>
      </li>
    );
  };

  return (
    <>
      {/* Pe perete, dunga trece pe la mijlocul mașinii mari. */}
      <div className="v-wall v-wall-fresh mt-5 [--floor:5.2rem] [--paint:52%] md:mt-2 md:[--floor:7.4rem]">
        <ul className={`v-side relative z-10 grid items-end gap-x-3 md:gap-x-10 ${ROWS[Math.min(models.length, FRONT) - 1]}`}>
          {models.slice(0, FRONT).map(car)}
        </ul>
      </div>

      {counts.length > 0 ? (
        <div className="v-side mt-8 grid gap-x-12 gap-y-3 md:mt-14 md:grid-cols-[minmax(0,17rem)_1fr] md:items-end">
          <div aria-live="polite" className="flex items-baseline justify-between gap-4 md:block">
            <p className="v-display v-h3">{copy.story.yearLabel}</p>
            <p className="text-(--c-muted) md:mt-2 md:min-h-14">
              {year == null ? (
                copy.lot.count(models.length)
              ) : (
                <>
                  <span className="block max-md:hidden">{matching > 0 ? copy.lot.match(matching) : copy.lot.none}</span>
                  <button type="button" onClick={() => setYear(null)} className="font-semibold text-(--c-accent) hover:text-(--c-accent-hover)">
                    {copy.lot.reset}
                  </button>
                </>
              )}
            </p>
          </div>
          <YearSlider
            counts={counts}
            first={first}
            year={year ?? Math.round((first + last) / 2)}
            lit={year != null}
            onChange={setYear}
            label={copy.story.yearLabel}
            hint={copy.story.drag}
            className="h-28 md:h-40"
          />
        </div>
      ) : null}

      {models.length > FRONT ? (
        <ul className="v-side mt-8 grid grid-cols-3 gap-x-3 gap-y-6 md:mt-14 md:gap-x-8 md:gap-y-12 lg:grid-cols-4">
          {models.slice(FRONT).map((model, index) => car(model, index + FRONT))}
        </ul>
      ) : null}
      <div className="h-14 md:h-28" />
    </>
  );
}
