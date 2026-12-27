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

/** Anul mașinii: cursorul arată câte modele din acel an au piese la noi și care sunt. */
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
  const shown = matching.filter((model) => model.cut || model.photo).slice(0, SHOWN);

  return (
    <div>
      <div className="flex flex-wrap items-end gap-x-8 gap-y-2">
        <output htmlFor="an" className="v-display block text-[clamp(4rem,15vw,11rem)] leading-[0.8] tabular-nums">
          {year}
        </output>
        <p className="max-w-md text-lg text-white/90 md:pb-1 md:text-2xl">{copy.yearModels(matching.length)}</p>
      </div>

      <div className="mt-6 md:mt-8">
        <YearSlider
          counts={counts}
          first={first}
          year={year}
          onChange={setYear}
          label={copy.yearLabel}
          hint={copy.drag}
          className="h-24 md:h-40"
        />
      </div>

      {/* Mașinile stau chiar pe podeaua secțiunii, nu în rame. */}
      <ul className="mt-8 grid grid-cols-3 gap-x-3 gap-y-6 md:mt-12 md:gap-x-6 lg:grid-cols-6">
        {shown.map((model) => (
          <li key={model.path} className="v-swap">
            <Link href={catalogHref(locale, model.path)} className="group block">
              <CarCutout
                id={model.path.slice(1).replace("/", "-")}
                picture={model}
                sizes="(min-width: 1024px) 200px, 33vw"
                className="aspect-[4/3]"
              />
              <span className="mt-2 block font-semibold leading-tight max-md:text-sm">
                <span className="v-link group-hover:bg-[length:100%_2px]">
                  {model.brand} {model.name}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
