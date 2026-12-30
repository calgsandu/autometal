"use client";

import { useState } from "react";
import Link from "next/link";
import { catalogCopy, catalogHref, type CatalogLocale } from "@/lib/vitrina/i18n";
import { modelTypeSuffix } from "@/lib/vitrina/seo";
import { CarCutout, type CarPicture } from "../car-cut";
import { YearSlider } from "../year-slider";

export type LotModel = CarPicture & {
  slug: string;
  name: string;
  years: string | null;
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
  tip,
}: {
  locale: CatalogLocale;
  brand: { name: string; slug: string };
  models: LotModel[];
  /** Categoria aleasă deja: linkurile duc la piesele ei, nu la toate ale modelului. */
  tip?: string;
}) {
  const copy = catalogCopy(locale);
  const [year, setYear] = useState<number | null>(null);

  // În față stau cele mai cerute mașini care au poză; fără ea, peretele ar rămâne gol.
  const pictured = models.filter((model) => model.cut);
  const front = (pictured.length > 0 ? pictured : models).slice(0, FRONT);
  const rest = models.filter((model) => !front.includes(model));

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
    const inFront = index < front.length;
    const dark = year != null && !from(model, year);
    const path = `/${brand.slug}/${model.slug}`;
    return (
      <li
        key={model.slug}
        // Cea mai cerută stă la mijloc, între celelalte două.
        className={index === 1 && front.length === FRONT ? "-order-1" : undefined}
      >
        <Link
          // Anul ales merge mai departe: pagina modelului arată doar piesele din el.
          href={`${catalogHref(locale, tip ? modelTypeSuffix(path, tip) : path)}${year == null ? "" : `?an=${year}`}`}
          className="group block"
        >
          <span className={`block ${inFront ? "relative" : "v-bay"}`}>
            {/* Se stinge doar mașina: zidul din spatele ei e al întregului rând. */}
            <span className={`relative block transition-opacity duration-500 ${dark ? "opacity-20" : ""}`}>
              {model.cut ? <span aria-hidden className="v-shadow" /> : null}
              <CarCutout
                id={`${brand.slug}-${model.slug}`}
                picture={model}
                alt={`${brand.name} ${model.name}`}
                arrive={lead}
                eager={index < 7}
                sizes={lead ? "(min-width: 768px) 44vw, 46vw" : inFront ? "(min-width: 768px) 26vw, 30vw" : "(min-width: 1024px) 300px, 32vw"}
                className={lead ? "aspect-[16/10]" : inFront ? "aspect-[4/3]" : "mx-[6%] aspect-[4/3]"}
              />
            </span>
          </span>
          <span className={`block leading-tight transition-opacity duration-500 ${dark ? "opacity-20" : ""} ${inFront ? "h-[4.75rem] pt-4 md:h-[6.5rem] md:pt-7" : "pt-2 md:pt-3"}`}>
            <span
              className={`block font-semibold tracking-[-0.02em] transition-colors group-hover:text-(--c-accent) ${lead ? "md:text-3xl md:leading-none" : "md:text-xl md:leading-tight"}`}
            >
              {model.name}
            </span>
            {model.years ? <span className="mt-0.5 block text-sm text-(--c-muted) md:mt-1 md:text-base">{model.years}</span> : null}
          </span>
        </Link>
      </li>
    );
  };

  return (
    <>
      {/* Pe perete, dunga trece pe la mijlocul mașinii mari. */}
      <div className="v-wall v-wall-fresh mt-5 [--floor:5.2rem] [--halou:-600%] [--paint:52%] md:mt-2 md:[--floor:7.4rem]">
        <ul className={`v-side relative z-10 grid items-end gap-x-3 md:gap-x-10 ${ROWS[front.length - 1]}`}>
          {front.map(car)}
        </ul>
      </div>

      {counts.length > 0 ? (
        <div className="v-side mt-8 grid gap-x-12 gap-y-3 md:mt-14 md:grid-cols-[minmax(0,17rem)_1fr] md:items-end">
          <div className="flex items-baseline justify-between gap-4 md:block">
            <p className="v-display v-h3">{copy.story.yearLabel}</p>
            <div className="md:mt-2 md:min-h-14">
              {/* Mașinile din alți ani se sting; în cuvinte, doar când nu rămâne niciuna. */}
              <p aria-live="polite" className={matching > 0 ? "sr-only" : "text-(--c-muted) max-md:sr-only"}>
                {year == null ? null : matching > 0 ? copy.lot.match(matching) : copy.lot.none}
              </p>
              {year == null ? null : (
                <button type="button" onClick={() => setYear(null)} className="font-semibold text-(--c-accent) hover:text-(--c-accent-hover)">
                  {copy.lot.reset}
                </button>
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
            className="h-28 md:h-40"
          />
        </div>
      ) : null}

      {rest.length > 0 ? (
        <ul className="v-side v-lot mt-8 grid grid-cols-3 gap-x-3 gap-y-6 [--loc:0.75rem] md:mt-14 md:gap-x-8 md:gap-y-12 md:[--loc:2rem] lg:grid-cols-4">
          {rest.map((model, index) => car(model, index + front.length))}
        </ul>
      ) : null}
      <div className="h-14 md:h-28" />
    </>
  );
}
