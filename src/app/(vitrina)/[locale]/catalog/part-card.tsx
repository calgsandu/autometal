import Link from "next/link";
import Image from "next/image";
import { ViewTransition } from "react";
import { catalogCopy, catalogHref, type CatalogLocale } from "@/lib/vitrina/i18n";
import { listEntries, type ListEntry } from "@/lib/vitrina/part-title";
import { matchesCode } from "@/lib/vitrina/search";
import { SheetFrame } from "./sheet-frame";

export type CardPart = {
  id: string;
  code: string | null;
  description: string;
  isLocal: boolean;
  priceLei: number | null;
  image: string | null;
};

/**
 * O piesă din listă (model, categorie, căutare, „alte piese”): poza și denumirea; tot cardul duce
 * la ea. Stânga și dreapta sunt un singur card, iar partea se alege pe pagina piesei: aici se scrie
 * doar când avem numai una. Codul apare doar când fără el două piese ar arăta la fel (`exact`).
 */
export function PartCell({
  locale,
  entry: { name, meta, cells, exact },
  eager = false,
}: {
  locale: CatalogLocale;
  entry: ListEntry<CardPart>;
  /** Celulele din primul ecran: poza pornește odată cu pagina. */
  eager?: boolean;
}) {
  const copy = catalogCopy(locale);
  const [first, second] = cells;
  const pictured = cells.find(({ part }) => part.image)?.part;
  const href = ({ part }: typeof first) => catalogHref(locale, `/piesa/${part.id}`);
  const told = exact || !second || first.part.priceLei != null;

  const facts = ({ side, words, part }: typeof first) => (
    <span className="flex flex-wrap gap-x-2 py-0.5">
      {words ? (
        <span className="block first-letter:uppercase">{side === "L" ? copy.product.left : side === "R" ? copy.product.right : words}</span>
      ) : null}
      {exact && (part.code || part.isLocal) ? <span className="wrap-anywhere">{part.code ?? copy.common.local}</span> : null}
      {part.priceLei != null ? <span className="font-bold tabular-nums">{copy.common.price(part.priceLei)}</span> : null}
    </span>
  );

  return (
    <li className={`group/part relative text-sm text-(--c-muted) md:text-base ${pictured ? "" : "py-2.5 sm:py-0"}`}>
      {pictured ? (
        <span className="relative mb-2.5 block aspect-[4/3] overflow-hidden rounded-(--panel) bg-(--c-surface-2) transition-colors group-hover/part:bg-[#dfe7f7] md:mb-3.5">
          {/* Aceeași poză e și pe pagina piesei: la apăsare, crește până la locul ei. */}
          <ViewTransition name={`piesa-${pictured.id}`} share="drum" default="none">
            <Image
              src={pictured.image!}
              alt={pictured.description}
              fill
              loading={eager ? "eager" : "lazy"}
              decoding={eager ? "sync" : "async"}
              sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
              className="object-contain p-3 mix-blend-multiply md:p-5"
            />
          </ViewTransition>
        </span>
      ) : null}
      <Link href={href(first)} className="block before:absolute before:inset-0">
        <span className="block text-base font-semibold leading-snug text-(--c-ink) transition-colors group-hover/part:text-(--c-accent) md:text-lg md:leading-snug">
          {name}
        </span>
        {meta ? <span className="line-clamp-2">{meta}</span> : null}
        {told ? facts(first) : <span className="sr-only">{copy.product.left}</span>}
      </Link>
      {/* Cealaltă parte: pe ecran doar când are ce spune sau când ajungi la ea din taste. */}
      {second ? (
        <Link
          href={href(second)}
          className={told ? "relative block w-fit transition-colors hover:text-(--c-accent)" : "sr-only focus-visible:not-sr-only focus-visible:mt-1.5"}
        >
          <span className="sr-only">{name}, </span>
          {facts(second)}
        </Link>
      ) : null}
    </li>
  );
}

/** O listă de piese pe toată lățimea: categorie, căutare, „alte piese”. */
export function PartSheet({
  locale,
  parts,
  query = "",
  eager = 0,
  limit,
}: {
  locale: CatalogLocale;
  /** `fitmentId`: mașina și anii ei; fără el, perechile se fac după `meta`. */
  parts: (CardPart & { meta?: string | null; years?: string | null; fitmentId?: string })[];
  /** Ce s-a căutat: piesa găsită după cod își arată codul. */
  query?: string;
  /** Câte poze din primul ecran pornesc odată cu pagina. */
  eager?: number;
  /** Câte carduri se văd cel mult; o pereche e un singur card. */
  limit?: number;
}) {
  const entries = listEntries(parts, locale, ({ fitmentId, meta }) => fitmentId ?? meta ?? null, limit).map((entry) => ({
    ...entry,
    exact: entry.exact || entry.cells.some(({ part }) => matchesCode(query, part.code)),
  }));
  const pictured = ({ cells }: (typeof entries)[number]) => cells.some(({ part }) => part.image);
  const cell = (entry: (typeof entries)[number], index: number) => (
    <PartCell key={entry.cells[0].part.id} locale={locale} entry={entry} eager={index < eager} />
  );
  return <SheetFrame shown={entries.filter(pictured).map(cell)} plain={entries.filter((entry) => !pictured(entry)).map(cell)} />;
}
