"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { catalogCopy, catalogHref, type CatalogLocale } from "@/lib/vitrina/i18n";
import { CarCutout, type CarPicture } from "./car-cut";
import { YearSlider } from "./year-slider";

export type YearModel = CarPicture & {
  brand: string;
  name: string;
  path: string;
  from: number;
  to: number;
};

const SHOWN = 6;

/**
 * „Mașina ta are 20 de ani? Și noi.”: vârsta de pe perete se schimbă odată cu anul ales,
 * iar în față parchează mașinile din anul acela pentru care avem piese.
 */
export function Years({
  locale,
  models,
  first,
  last,
  initial,
}: {
  locale: CatalogLocale;
  models: YearModel[];
  first: number;
  last: number;
  initial: number;
}) {
  const copy = catalogCopy(locale).story;
  const [year, setYear] = useState(initial);
  const counts = useMemo(
    () =>
      Array.from({ length: last - first + 1 }, (_, offset) => {
        const at = first + offset;
        return models.filter((model) => model.from <= at && model.to >= at).length;
      }),
    [models, first, last],
  );
  const matching = models.filter((model) => model.from <= year && model.to >= year);
  const shown = matching.filter((model) => model.cut).slice(0, SHOWN);

  return (
    <>
      <div className="v-blue v-painted [--floor:6.5rem] md:[--floor:7.5rem]">
        <div className="v-side pt-10 md:pt-20">
          <h2 className="v-display v-h1">
            <span className="block">{copy.question(last - year)}</span>
            <span className="block">{copy.answer(last - year, matching.length)}</span>
          </h2>
          <p className="mt-4 text-lg md:mt-6 md:text-2xl">{copy.text}</p>
        </div>
        {/* Mașinile stau pe podea, în fața peretelui; numele e scris jos, în fața lor. */}
        <ul className="v-side mt-6 grid grid-cols-3 gap-x-3 md:mt-8 md:gap-x-6 lg:grid-cols-6">
          {shown.map((model, position) => (
            <li key={model.path} className={`v-swap ${position > 2 ? "max-lg:hidden" : ""}`}>
              <Link href={catalogHref(locale, model.path)} className="group block text-(--c-ink)">
                <span className="relative block">
                  <span aria-hidden className="v-shadow" />
                  <CarCutout
                    id={model.path.slice(1).replace("/", "-")}
                    picture={model}
                    sizes="(min-width: 1024px) 220px, 33vw"
                    className="aspect-[4/3]"
                  />
                </span>
                <span className="block h-[5.5rem] pt-4 leading-tight md:h-[6.5rem] md:pt-6 md:text-lg md:leading-tight">
                  <span className="block text-(--c-muted)">{model.brand}</span>
                  <span className="font-semibold group-hover:text-(--c-accent)">{model.name}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>

      <div className="v-side pb-14 pt-3 md:pb-28 md:pt-6">
        <YearSlider
          counts={counts}
          first={first}
          year={year}
          onChange={setYear}
          label={copy.yearLabel}
          hint={copy.drag}
          className="h-36 md:h-56"
        />
        <p aria-live="polite" className="mt-4 text-lg md:mt-6 md:text-xl">
          {copy.yearModels(matching.length)}
        </p>
      </div>
    </>
  );
}
