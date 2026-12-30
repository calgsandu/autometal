"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { fits, type YearRange } from "@/lib/vitrina/fits";
import { catalogCopy, type CatalogLocale } from "@/lib/vitrina/i18n";
import { Blank } from "../../blank";
import { SheetFrame } from "../../sheet-frame";
import { Strip } from "../../strip";
import { TabThumb } from "../../tab-thumb";

type Cell = YearRange & { photo: boolean; node: ReactNode };

export type PartGroup = {
  slug: string;
  type: string;
  thumb: string | null;
  cells: Cell[];
};

/**
 * Tipurile de piese, anul mașinii și piesele. Pe calculator, meniul stă în stânga și
 * rămâne pe ecran cât derulezi; pe telefon e o bandă sub antet. Pagina vine gata făcută, cu
 * toate piesele; `?tip=` și `?an=` se citesc aici, în browser, deci filtrul nu
 * așteaptă serverul.
 */
export function PartsByType({
  locale,
  base,
  car,
  groups,
}: {
  locale: CatalogLocale;
  base: string;
  /** Numele mașinii: rămâne în meniu după ce titlul paginii a urcat. */
  car: ReactNode;
  groups: PartGroup[];
}) {
  const copy = catalogCopy(locale);
  const list = useRef<HTMLElement>(null);
  const menu = useRef<HTMLElement>(null);
  const [chosen, setChosen] = useState<Chosen>({ tip: null, an: null });

  const cells = groups.flatMap((group) => group.cells);
  const starts = cells.flatMap(({ from }) => (from == null ? [] : [from]));
  const first = Math.min(...starts);
  const last = Math.max(...cells.flatMap(({ from, to }) => (from == null ? [] : [to ?? from])));
  // Când toate piesele merg la toți anii, n-are ce alege.
  const years = new Set(cells.filter(({ from }) => from != null).map(({ from, to }) => `${from}-${to}`)).size > 1
    ? Array.from({ length: last - first + 1 }, (_, offset) => last - offset)
    : [];

  // O valoare necunoscută în URL (link vechi) arată toate piesele, nu o pagină goală.
  const year = years.includes(Number(chosen.an)) ? Number(chosen.an) : null;
  const shown = groups
    .map((group) => ({ ...group, cells: group.cells.filter((cell) => fits(cell, year)) }))
    .filter((group) => group.cells.length > 0);
  const active = shown.some((group) => group.slug === chosen.tip) ? chosen.tip : null;

  const hrefTo = (tip: string | null, an: number | null) => {
    const query = new URLSearchParams({ ...(tip ? { tip } : {}), ...(an ? { an: String(an) } : {}) }).toString();
    return query ? `${base}?${query}` : base;
  };
  const go = (href: string) => {
    window.history.pushState(null, "", href);
    // Derulat mai jos, filtrul nou ar lăsa clientul la mijlocul listei scurtate.
    list.current?.scrollIntoView({ block: "start" });
  };

  // Pe telefon, tipul ales de pe prima pagină poate fi dincolo de marginea benzii.
  useEffect(() => {
    const strip = menu.current!.querySelector("ul")!;
    const item = strip.querySelector("[aria-current]")!.parentElement!;
    strip.scrollLeft = item.offsetLeft - (strip.clientWidth - item.clientWidth) / 2;
  }, [active]);

  const tab = (slug: string | null, label: string, count: number, thumb: string | null = null) => {
    const href = hrefTo(slug, year);
    return (
      <li key={slug ?? ""} className="shrink-0">
        <a
          href={href}
          aria-current={active === slug ? "true" : undefined}
          onClick={(event: MouseEvent) => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            go(href);
          }}
          className="v-tab lg:min-h-10"
        >
          {/* În meniul din stânga ar strica alinierea: piesele se văd oricum alături. */}
          <TabThumb src={thumb} className="lg:hidden" />
          {label}
          <span className="font-normal text-(--c-muted-2) lg:ml-auto">{count}</span>
        </a>
      </li>
    );
  };

  return (
    <>
      {/* Singură în Suspense: altfel piesele ar lipsi din pagina gata făcută. */}
      <Suspense fallback={null}>
        <FromUrl onChange={setChosen} />
      </Suspense>

      <div id="piese" className="scroll-mt-16 lg:px-(--side) lg:grid lg:scroll-mt-20 lg:grid-cols-[17rem_1fr] lg:items-start lg:gap-16 lg:pt-16">
        <div className="sticky top-[4.25rem] z-30 flex items-center gap-4 border-b border-(--c-line-2)! bg-white pr-(--side) lg:top-[5.5rem] lg:max-h-[calc(100svh-5.5rem)] lg:flex-col lg:items-stretch lg:gap-0 lg:overflow-y-auto lg:border-0 lg:pb-12 lg:pr-0 lg:[mask-image:linear-gradient(#000_calc(100%-3rem),transparent)] lg:[scrollbar-width:none]">
          <nav ref={menu} aria-label={copy.model.categories} className="min-w-0 flex-1 lg:order-last lg:mt-5 lg:flex-none">
            <Strip locale={locale} listClassName="gap-7 pl-(--side) lg:flex-col lg:gap-0 lg:overflow-visible lg:pl-0">
              {tab(null, copy.common.all, shown.reduce((sum, group) => sum + group.cells.length, 0))}
              {shown.map((group) => tab(group.slug, group.type, group.cells.length, group.thumb))}
            </Strip>
          </nav>
          <div className="shrink-0">
            <p className="v-display v-h3 max-lg:hidden">{car}</p>
            {years.length > 0 ? (
              <p className="lg:mt-2">
                <span className="text-(--c-muted) max-lg:hidden">{copy.story.yearLabel}: </span>
                <Blank
                  label={copy.story.yearLabel}
                  text={year == null ? copy.lot.anyYear.toLocaleLowerCase(locale) : String(year)}
                  empty={year == null}
                  value={String(year ?? "")}
                  onChange={(value) => go(hrefTo(active, Number(value) || null))}
                >
                  <option value="">{copy.lot.anyYear}</option>
                  {years.map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </Blank>
              </p>
            ) : null}
          </div>
        </div>

        <section
          ref={list}
          className="flex min-w-0 scroll-mt-32 flex-col gap-10 pb-14 pt-6 max-lg:px-(--side) md:gap-20 md:pb-28 lg:scroll-mt-20 lg:pt-0"
        >
          {shown.map((group) => (
            <div
              key={group.slug}
              id={group.slug}
              hidden={active !== null && active !== group.slug}
              className="v-swap scroll-mt-36 [--from:1.5rem]"
            >
              <h2 className="v-display v-h2">{group.type}</h2>
              <div className="mt-4 md:mt-7">
                <SheetFrame
                  wide={false}
                  shown={group.cells.filter((cell) => cell.photo).map((cell) => cell.node)}
                  plain={group.cells.filter((cell) => !cell.photo).map((cell) => cell.node)}
                />
              </div>
            </div>
          ))}
        </section>
      </div>
    </>
  );
}

type Chosen = { tip: string | null; an: string | null };

function FromUrl({ onChange }: { onChange: (chosen: Chosen) => void }) {
  const search = useSearchParams();
  const tip = search.get("tip");
  const an = search.get("an");
  useLayoutEffect(() => onChange({ tip, an }), [tip, an, onChange]);
  return null;
}
