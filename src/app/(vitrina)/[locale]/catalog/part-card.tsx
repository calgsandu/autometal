import Link from "next/link";
import Image from "next/image";
import { ViewTransition } from "react";
import { catalogCopy, catalogHref, type CatalogLocale } from "@/lib/vitrina/i18n";
import { joinSides, type PartEntry } from "@/lib/vitrina/part-title";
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
 * O piesă din listă (model, categorie, căutare, „alte piese”), cu eticheta ei de raft: partea
 * și codul. Stânga și dreapta aceleiași piese stau în același card, fiecare cu eticheta ei.
 * Fără poză, piesa e un rând: denumirea, apoi etichetele pe două coloane, ca într-un registru.
 */
export function PartCell({
  locale,
  entry: { name, cells },
  meta,
  eager = false,
}: {
  locale: CatalogLocale;
  entry: PartEntry<CardPart>;
  /** Rândul mic de sub denumire: mașina sau anii ei. */
  meta?: string | null;
  /** Celulele din primul ecran: poza pornește odată cu pagina. */
  eager?: boolean;
}) {
  const copy = catalogCopy(locale);
  const photos = cells.filter(({ part }) => part.image);
  const pictured = photos.length > 0;
  /** Fără parte în denumire: pe un rând, eticheta stă lângă nume, și pe telefon. */
  const whole = cells[0].side == null;

  /**
   * Se apasă tot cardul, nu doar eticheta. La o pereche cu poză, jumătatea stângă duce la piesa
   * din stânga și cea dreaptă la piesa din dreapta; pe un rând, denumirea duce la prima.
   */
  const reach = (index: number) =>
    cells.length === 1 || (!pictured && index === 0)
      ? "before:absolute before:inset-0"
      : pictured
        ? `before:absolute before:inset-y-0 before:w-1/2 ${index === 0 ? "before:left-0" : "before:right-0"}`
        : "";
  /** Dreapta stă mereu în dreapta, și când stânga lipsește; ce merge pe ambele le ocupă pe amândouă. */
  const column = {
    L: "",
    R: pictured ? "@min-[14rem]:col-start-2" : "col-start-2",
    LR: pictured ? "@min-[14rem]:col-span-2" : "col-span-2",
  };

  return (
    <li
      className={`group/part relative ${
        pictured
          ? "@container"
          : `grid items-center gap-x-8 gap-y-2 md:grid-cols-[minmax(0,1fr)_25rem] ${whole ? "grid-cols-[minmax(0,1fr)_auto]" : ""}`
      }`}
    >
      {pictured ? (
        <span className="relative mb-2.5 block aspect-[4/3] overflow-hidden rounded-(--panel) bg-(--c-surface-2) transition-colors group-hover/part:bg-[#dfe7f7] md:mb-3.5">
          {photos.map(({ part }, index) => (
            // Aceeași poză e și pe pagina piesei: la apăsare, crește până la locul ei.
            <ViewTransition key={part.id} name={`piesa-${part.id}`} share="drum" default="none">
              <Image
                src={part.image!}
                alt={part.description}
                fill
                loading={eager ? "eager" : "lazy"}
                decoding={eager ? "sync" : "async"}
                sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
                // La o pereche, poza o arată pe cea la care ești.
                className={`object-contain p-3 mix-blend-multiply transition-opacity duration-300 md:p-5 ${
                  photos.length < 2
                    ? ""
                    : index === 0
                      ? "group-has-[[data-side=R]:is(:hover,:focus-visible)]/part:opacity-0"
                      : "opacity-0 group-has-[[data-side=R]:is(:hover,:focus-visible)]/part:opacity-100"
                }`}
              />
            </ViewTransition>
          ))}
        </span>
      ) : null}
      <span className="block">
        <span className="block font-semibold leading-snug transition-colors group-hover/part:text-(--c-accent) md:text-lg md:leading-snug">{name}</span>
        {meta ? <span className="line-clamp-1 text-sm text-(--c-muted) md:text-base">{meta}</span> : null}
        {cells.some(({ part }) => part.isLocal) ? <span className="block text-sm text-(--c-muted) md:text-base">{copy.common.local}</span> : null}
      </span>
      <span
        className={`text-sm md:text-base ${
          whole ? "flex" : `grid gap-1 ${pictured ? "@min-[14rem]:grid-cols-2" : "grid-cols-2"}`
        } ${pictured ? "mt-2 md:mt-3" : ""}`}
      >
        {cells.map(({ side, words, part }, index) => (
          <Link
            key={part.id}
            href={catalogHref(locale, `/piesa/${part.id}`)}
            data-side={side}
            className={`block ${side ? column[side] : ""} ${reach(index)}`}
          >
            <span className={`v-label ${pictured && !whole ? "@min-[14rem]:flex-col @min-[14rem]:content-start @min-[14rem]:items-start @min-[14rem]:justify-center" : ""}`}>
              <span className="sr-only">{name}</span>
              <span className={side || !part.code ? "font-medium first-letter:uppercase" : undefined}>
                {side === "L" ? copy.product.left : side === "R" ? copy.product.right : (words ?? (part.code ? copy.product.code : copy.garage.seePart))}
              </span>
              {part.code ? <span className="wrap-anywhere">{part.code}</span> : null}
              {part.priceLei != null ? <span className="font-bold tabular-nums">{copy.common.price(part.priceLei)}</span> : null}
            </span>
          </Link>
        ))}
      </span>
    </li>
  );
}

/** O listă de piese pe toată lățimea: categorie, căutare, „alte piese”. */
export function PartSheet({
  locale,
  parts,
  eager = 0,
  limit,
}: {
  locale: CatalogLocale;
  /** `fitmentId`: mașina și anii ei; fără el, perechile se fac după `meta`. */
  parts: (CardPart & { meta?: string | null; fitmentId?: string })[];
  /** Câte poze din primul ecran pornesc odată cu pagina. */
  eager?: number;
  /** Câte carduri se văd cel mult; o pereche e un singur card. */
  limit?: number;
}) {
  const entries = joinSides(parts, locale, ({ fitmentId, meta }) => fitmentId ?? meta ?? null).slice(0, limit);
  const pictured = ({ cells }: (typeof entries)[number]) => cells.some(({ part }) => part.image);
  const cell = (entry: (typeof entries)[number], index: number) => (
    <PartCell key={entry.cells[0].part.id} locale={locale} entry={entry} meta={entry.cells[0].part.meta} eager={index < eager} />
  );
  return <SheetFrame shown={entries.filter(pictured).map(cell)} plain={entries.filter((entry) => !pictured(entry)).map(cell)} />;
}
