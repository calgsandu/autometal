"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { catalogCopy, type CatalogLocale } from "@/lib/vitrina/i18n";
import { SheetFrame } from "../../sheet-frame";
import { Strip } from "../../strip";
import { TabThumb } from "../../tab-thumb";

type Cell = { from: number | null; to: number | null; photo: boolean; node: ReactNode };

export type PartGroup = {
  slug: string;
  type: string;
  thumb: string | null;
  /** Prima piesă, în varianta mare; null = poza ei nu e destul de bună. */
  lead: ReactNode;
  cells: Cell[];
};

/** De la câte piese cu poză prima se arată mare: atunci rândurile de lângă ea ies pline. */
const BIG_FROM = 5;

/** Piesa fără ani rămâne mereu în listă: s-ar putea să fie cea căutată. */
const fits = ({ from, to }: Cell, year: number | null) =>
  year == null || from == null || (from <= year && (to ?? from) >= year);

/**
 * Taburile pe tipuri, anul mașinii și piesele de sub ele. Pagina vine gata făcută, cu
 * toate piesele; `?tip=` și `?an=` se citesc aici, în browser, deci filtrul nu
 * așteaptă serverul.
 */
export function PartsByType({ locale, base, groups }: { locale: CatalogLocale; base: string; groups: PartGroup[] }) {
  const copy = catalogCopy(locale);
  const list = useRef<HTMLElement>(null);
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

  const tab = (slug: string | null, label: string, thumb: string | null = null) => {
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
          className="v-tab"
        >
          <TabThumb src={thumb} />
          {label}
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

      <div className="v-blue sticky top-16 z-30 bg-(--c-deep) text-white">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-5 sm:px-8 md:gap-6">
          <nav aria-label={copy.model.categories} className="min-w-0 flex-1">
            <Strip locale={locale} listClassName="gap-6">
              {tab(null, copy.common.all)}
              {shown.map((group) => tab(group.slug, group.type, group.thumb))}
            </Strip>
          </nav>
          {years.length > 0 ? (
            <select
              aria-label={copy.story.yearLabel}
              value={year ?? ""}
              onChange={(event) => go(hrefTo(active, Number(event.target.value) || null))}
              className={`v-year shrink-0 font-semibold tabular-nums ${year == null ? "" : "v-year-on"}`}
            >
              <option value="">{copy.lot.anyYear}</option>
              {years.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          ) : null}
        </div>
      </div>

      <section ref={list} className="mx-auto max-w-7xl scroll-mt-28 px-5 pb-12 pt-7 sm:px-8 md:scroll-mt-32 md:pb-28 md:pt-14">
        <div className="flex flex-col gap-9 md:gap-20">
          {shown.map((group) => {
            const photos = group.cells.filter((cell) => cell.photo);
            const whole = photos[0] === groups.find((entry) => entry.slug === group.slug)!.cells[0];
            const big = group.lead != null && whole && photos.length >= BIG_FROM;
            return (
              <div key={group.slug} id={group.slug} hidden={active !== null && active !== group.slug} className="scroll-mt-36">
                <div className="flex items-baseline justify-between gap-6">
                  <h2 className="v-display text-[2rem] leading-none md:text-6xl">{group.type}</h2>
                  <p className="whitespace-nowrap text-(--c-muted) md:text-lg">{copy.common.parts(group.cells.length)}</p>
                </div>
                <div className="mt-3 md:mt-6">
                  <SheetFrame
                    shown={photos.map((cell, index) => (big && index === 0 ? group.lead : cell.node))}
                    plain={group.cells.filter((cell) => !cell.photo).map((cell) => cell.node)}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>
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
