"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { catalogCopy, catalogHref, type CatalogLocale } from "@/lib/vitrina/i18n";

export type YearModel = {
  brand: string;
  name: string;
  path: string;
  from: number;
  to: number;
  photo: string | null;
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
  const highest = Math.max(...counts);
  const matching = models.filter((model) => model.from <= year && model.to >= year);
  const shown = matching.filter((model) => model.photo).slice(0, SHOWN);

  return (
    <div>
      <div className="flex flex-wrap items-end gap-x-8 gap-y-2">
        <output htmlFor="an" className="v-display block text-[clamp(4rem,15vw,11rem)] leading-[0.8] tabular-nums">
          {year}
        </output>
        <p className="max-w-md text-lg text-white/90 md:pb-1 md:text-2xl">{copy.yearModels(matching.length)}</p>
      </div>

      <div className="relative mt-6 h-24 md:mt-8 md:h-40">
        <div aria-hidden className="absolute inset-x-[11px] bottom-6 top-0 flex items-end gap-px md:gap-[3px]">
          {counts.map((count, offset) => {
            const at = first + offset;
            return (
              <span
                key={at}
                className={`flex-1 transition-[background-color] duration-150 ${at === year ? "bg-white" : "bg-white/25"}`}
                style={{ height: `${Math.max(3, (count / highest) * 100)}%` }}
              />
            );
          })}
        </div>
        <input
          id="an"
          type="range"
          min={first}
          max={last}
          value={year}
          onChange={(event) => setYear(Number(event.target.value))}
          aria-label={copy.yearLabel}
          className="v-range absolute inset-x-0 bottom-0 h-full w-full"
        />
      </div>
      <div className="mt-2 flex justify-between px-1 text-white/75">
        <span>{first}</span>
        <span>{copy.drag}</span>
        <span>{last}</span>
      </div>

      <ul className="mt-6 grid grid-cols-3 gap-x-3 gap-y-5 md:mt-8 md:gap-x-4 md:gap-y-6 lg:grid-cols-6">
        {shown.map((model) => (
          <li key={model.path}>
            <Link href={catalogHref(locale, model.path)} className="group block">
              <span className="relative block aspect-[4/3] overflow-hidden rounded-md bg-white/10">
                <Image
                  src={model.photo!}
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 200px, 33vw"
                  className="object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </span>
              <span className="mt-2 block font-semibold leading-tight max-md:text-sm group-hover:underline">
                {model.brand} {model.name}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
