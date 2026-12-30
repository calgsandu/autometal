import Link from "next/link";
import Image from "next/image";
import { ViewTransition } from "react";
import { catalogCopy, catalogHref, type CatalogLocale } from "@/lib/vitrina/i18n";
import { SheetFrame } from "./sheet-frame";

export type CardPart = {
  id: string;
  code: string | null;
  description: string;
  isLocal: boolean;
  priceLei: number | null;
};

/**
 * O piesă din listă (model, căutare, „alte piese”). Cea cu poză stă pe un fond deschis
 * în care se pierde albul pozei; cea fără poză e doar text, nu un pătrat gri gol.
 */
export function PartCell({
  locale,
  part,
  image,
  meta,
  eager = false,
}: {
  locale: CatalogLocale;
  part: CardPart;
  image: string | null;
  /** Rândul mic de sub cod: mașina sau anii ei. */
  meta?: string | null;
  /** Celulele din primul ecran: poza pornește odată cu pagina. */
  eager?: boolean;
}) {
  const copy = catalogCopy(locale).common;

  return (
    <li>
      <Link
        href={catalogHref(locale, `/piesa/${part.id}`)}
        className={`group flex h-full flex-col ${
          image ? "" : "rounded-xl bg-(--c-surface-2) px-3.5 py-3 transition-colors hover:bg-(--c-hover) md:px-5 md:py-4"
        }`}
      >
        {image ? (
          <span className="relative mb-2.5 block aspect-[4/3] overflow-hidden rounded-xl bg-(--c-surface-2) transition-colors group-hover:bg-[#dfe7f7] md:mb-3.5 md:rounded-2xl">
            {/* Aceeași poză e și pe pagina piesei: la apăsare, crește până la locul ei. */}
            <ViewTransition name={`piesa-${part.id}`} share="drum" default="none">
              <Image
                src={image}
                alt={part.description}
                fill
                loading={eager ? "eager" : "lazy"}
                decoding={eager ? "sync" : "async"}
                sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
                className="v-lift object-contain p-3 mix-blend-multiply md:p-5"
              />
            </ViewTransition>
          </span>
        ) : null}
        <span className="font-semibold leading-snug transition-colors group-hover:text-(--c-accent) md:text-lg md:leading-snug">
          {part.description}
        </span>
        <span className="mt-1 block text-sm text-(--c-muted) md:text-base">
          {part.code ? <span className="block truncate">{part.code}</span> : null}
          {meta ? <span className="line-clamp-1">{meta}</span> : null}
          {part.isLocal ? <span className="block">{copy.local}</span> : null}
          {part.priceLei != null ? (
            <span className="mt-2 block text-lg font-bold tabular-nums text-(--c-ink)">{copy.price(part.priceLei)}</span>
          ) : null}
        </span>
      </Link>
    </li>
  );
}

/** O listă de piese pe toată lățimea: categorie, căutare, „alte piese”. */
export function PartSheet({
  locale,
  parts,
  eager = 0,
}: {
  locale: CatalogLocale;
  parts: (CardPart & { image: string | null; meta?: string | null })[];
  /** Câte poze din primul ecran pornesc odată cu pagina. */
  eager?: number;
}) {
  const cell = (part: (typeof parts)[number], index: number) => (
    <PartCell key={part.id} locale={locale} part={part} image={part.image} meta={part.meta} eager={index < eager} />
  );
  return (
    <SheetFrame
      shown={parts.filter((part) => part.image).map(cell)}
      plain={parts.filter((part) => !part.image).map(cell)}
    />
  );
}
