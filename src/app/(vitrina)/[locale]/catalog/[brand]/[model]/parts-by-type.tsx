"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { fits, type YearRange } from "@/lib/vitrina/fits";
import { catalogCopy, type CatalogLocale } from "@/lib/vitrina/i18n";
import { Blank } from "../../blank";
import { SheetFrame } from "../../sheet-frame";
import { Strip } from "../../strip";
import { TabThumb } from "../../tab-thumb";

export type TypeLink = {
  slug: string;
  title: string;
  href: string;
  thumb: string | null;
  /** Anii fiecărei piese din categorie, ca numărul din meniu să țină cont de anul ales. */
  ranges: YearRange[];
};

export type PartGroup = {
  slug: string;
  title: string;
  cells: (YearRange & { photo: boolean; node: ReactNode })[];
};

/**
 * Categoriile, anul mașinii și piesele. Pe calculator, meniul stă în stânga și rămâne pe
 * ecran cât derulezi; pe telefon e o bandă sub antet. Fiecare categorie are pagina ei;
 * anul (`?an=`) se citește aici, în browser, deci alegerea lui nu așteaptă serverul.
 */
export function PartsByType({
  locale,
  base,
  selected,
  menu,
  groups,
}: {
  locale: CatalogLocale;
  /** Pagina modelului, cu toate piesele lui. */
  base: string;
  /** Categoria deschisă; null = toate. */
  selected: string | null;
  menu: TypeLink[];
  groups: PartGroup[];
}) {
  const copy = catalogCopy(locale);
  const list = useRef<HTMLElement>(null);
  const [an, setAn] = useState<string | null>(null);

  const ranges = menu.flatMap((type) => type.ranges);
  const first = Math.min(...ranges.flatMap(({ from }) => from ?? []));
  const last = Math.max(...ranges.flatMap(({ from, to }) => (from == null ? [] : [to ?? from])));
  // Când toate piesele merg la toți anii, n-are ce alege.
  const years =
    new Set(ranges.filter(({ from }) => from != null).map(({ from, to }) => `${from}-${to}`)).size > 1
      ? Array.from({ length: last - first + 1 }, (_, offset) => last - offset)
      : [];
  // O valoare necunoscută în URL (link vechi) arată toate piesele, nu o pagină goală.
  const year = years.includes(Number(an)) ? Number(an) : null;

  const shown = groups
    .map((group) => ({ ...group, cells: group.cells.filter((cell) => fits(cell, year)) }))
    .filter((group) => group.cells.length > 0);
  const types = menu.map((type) => ({ ...type, count: type.ranges.filter((range) => fits(range, year)).length }));
  const query = year == null ? "" : `?an=${year}`;

  const choose = (value: number | null) => {
    window.history.pushState(null, "", value == null ? window.location.pathname : `?an=${value}`);
    // Derulat mai jos, anul nou ar lăsa clientul la mijlocul listei scurtate.
    list.current?.scrollIntoView({ block: "start" });
  };

  const tab = (slug: string | null, label: string, count: number, href: string, thumb: string | null = null) => (
    <li key={slug ?? ""} className="shrink-0">
      <Link href={`${href}${query}#piese`} aria-current={selected === slug ? "page" : undefined} className="v-tab lg:min-h-10">
        {/* În meniul din stânga ar strica alinierea: piesele se văd oricum alături. */}
        <TabThumb src={thumb} className="lg:hidden" />
        {label}
        <span className="font-normal text-(--c-muted-2) lg:ml-auto">{count}</span>
      </Link>
    </li>
  );

  const hasMenu = menu.length > 1;
  // O singură categorie, la toți anii: n-are ce filtra, deci piesele iau toată lățimea.
  const bare = !hasMenu && years.length === 0;

  return (
    <>
      {/* Singur în Suspense: altfel piesele ar lipsi din pagina gata făcută. */}
      <Suspense fallback={null}>
        <FromUrl onChange={setAn} />
      </Suspense>

      <div
        id="piese"
        className={`scroll-mt-16 lg:scroll-mt-20 lg:px-(--side) lg:pt-16 ${bare ? "" : "lg:grid lg:grid-cols-[17rem_1fr] lg:items-start lg:gap-16"}`}
      >
        {bare ? null : (
          <div className="sticky top-[4.25rem] z-30 flex items-center gap-4 border-b border-(--c-line-2)! bg-white pr-(--side) lg:top-[5.5rem] lg:max-h-[calc(100svh-5.5rem)] lg:flex-col lg:items-stretch lg:gap-0 lg:overflow-y-auto lg:border-0 lg:pb-12 lg:pr-0 lg:[mask-image:linear-gradient(#000_calc(100%-3rem),transparent)] lg:[scrollbar-width:none]">
            {hasMenu ? (
              <nav aria-label={copy.model.categories} className="min-w-0 flex-1 lg:order-last lg:flex-none">
                <Strip locale={locale} listClassName="gap-7 pl-(--side) lg:flex-col lg:gap-0 lg:overflow-visible lg:pl-0">
                  {tab(null, copy.common.all, types.reduce((sum, type) => sum + type.count, 0), base)}
                  {types.map((type) =>
                    type.count > 0 || type.slug === selected ? tab(type.slug, type.title, type.count, type.href, type.thumb) : null,
                  )}
                </Strip>
              </nav>
            ) : null}
            {years.length > 0 ? (
              <p className={`shrink-0 lg:mb-6 ${hasMenu ? "" : "pl-(--side) max-lg:py-2 lg:pl-0"}`}>
                <span className={`text-(--c-muted) ${hasMenu ? "max-lg:hidden" : ""}`}>{copy.story.yearLabel}: </span>
                <Blank
                  label={copy.story.yearLabel}
                  text={year == null ? copy.lot.anyYear.toLocaleLowerCase(locale) : String(year)}
                  empty={year == null}
                  value={String(year ?? "")}
                  onChange={(value) => choose(Number(value) || null)}
                >
                  <option value="">{copy.lot.anyYear}</option>
                  {years.map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </Blank>
              </p>
            ) : null}
          </div>
        )}

        <section
          ref={list}
          className="flex min-w-0 scroll-mt-32 flex-col gap-10 pb-14 pt-6 max-lg:px-(--side) md:gap-20 md:pb-28 lg:scroll-mt-20 lg:pt-0"
        >
          {shown.map((group) => (
            <div key={group.slug} className="v-swap [--from:1.5rem]">
              {/* Pe pagina unei categorii, numele ei e deja titlul paginii. */}
              {selected == null ? <h2 className="v-display v-h2 mb-4 md:mb-7">{group.title}</h2> : null}
              <SheetFrame
                wide={bare}
                shown={group.cells.filter((cell) => cell.photo).map((cell) => cell.node)}
                plain={group.cells.filter((cell) => !cell.photo).map((cell) => cell.node)}
              />
            </div>
          ))}
          {shown.length === 0 && year != null ? (
            <p className="text-lg md:text-xl">
              {copy.model.none(year)}{" "}
              <button
                type="button"
                onClick={() => choose(null)}
                className="font-semibold text-(--c-accent) transition-colors hover:text-(--c-accent-hover)"
              >
                {copy.lot.reset}
              </button>
            </p>
          ) : null}
        </section>
      </div>
    </>
  );
}

function FromUrl({ onChange }: { onChange: (an: string | null) => void }) {
  const an = useSearchParams().get("an");
  useLayoutEffect(() => onChange(an), [an, onChange]);
  return null;
}
