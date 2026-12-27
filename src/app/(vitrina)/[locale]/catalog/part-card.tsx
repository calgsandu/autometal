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
  fitLabel?: string;
  priceLei: number | null;
};

/**
 * O celulă din foaia de piese (model, căutare, „alte piese”). Piesa cu poză are zona
 * ei de imagine; cea fără poză e doar text, mai scundă, în loc de un pătrat gri gol.
 */
export function PartCell({
  locale,
  part,
  image,
  meta,
  eager = false,
  big = false,
}: {
  locale: CatalogLocale;
  part: CardPart;
  image: string | null;
  /** Rândul mic de sub denumire: compatibilitatea sau mașina + tipul. */
  meta?: string;
  /** Celulele din primul ecran: poza pornește odată cu pagina. */
  eager?: boolean;
  /** Prima piesă dintr-un grup mare ocupă patru celule. */
  big?: boolean;
}) {
  const subtitle = meta ?? part.fitLabel;
  const copy = catalogCopy(locale).common;

  return (
    <li className={big ? "col-span-2 row-span-2" : ""}>
      <Link
        href={catalogHref(locale, `/piesa/${part.id}`)}
        className={`group flex h-full flex-col outline-offset-[-3px]! ${image ? "" : "transition-colors hover:bg-(--c-surface-2)"}`}
      >
        {image ? (
          <div className={`relative ${big ? "min-h-44 flex-1 sm:min-h-0 max-sm:aspect-[8/5]" : "aspect-[3/2] md:aspect-[4/3]"}`}>
            {/* Aceeași poză e și pe pagina piesei: la apăsare, crește până la locul ei. */}
            <ViewTransition name={`piesa-${part.id}`} share="drum" default="none">
              <Image
                src={image}
                alt={part.description}
                fill
                loading={eager ? "eager" : "lazy"}
                decoding={eager ? "sync" : "async"}
                sizes={
                  big
                    ? "(min-width: 1024px) 50vw, 100vw"
                    : "(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
                }
                className={`v-lift object-contain ${big ? "p-4 md:p-8" : "p-2.5 md:p-4"}`}
              />
            </ViewTransition>
          </div>
        ) : null}
        <div className={`flex flex-col px-3 pb-3 md:px-5 md:pb-5 ${image ? "pt-1" : "flex-1 pt-3 md:pt-4"}`}>
          <p
            className={`line-clamp-2 font-semibold text-(--c-ink) transition-colors group-hover:text-(--c-accent) ${
              big ? "v-display text-2xl leading-[1.05] md:text-4xl" : "text-base leading-snug md:text-lg md:leading-snug"
            }`}
          >
            {part.description}
          </p>
          <div className={`mt-auto text-(--c-muted) ${big ? "pt-2 md:text-lg" : "pt-1 text-sm md:pt-1.5 md:text-[0.9375rem]"}`}>
            {part.code ? <p className="truncate">{part.code}</p> : null}
            {subtitle ? <p className="line-clamp-1">{subtitle}</p> : null}
            {part.isLocal ? <p>{copy.local}</p> : null}
            {part.priceLei != null ? (
              <p className="mt-2 text-lg font-bold tabular-nums text-(--c-ink)">{copy.price(part.priceLei)}</p>
            ) : null}
          </div>
        </div>
      </Link>
    </li>
  );
}

/** Foaia de piese de sub o piesă deschisă. */
export function PartSheet({
  locale,
  parts,
  metaOf,
}: {
  locale: CatalogLocale;
  parts: (CardPart & { image: string | null })[];
  metaOf?: (part: CardPart) => string | undefined;
}) {
  const cell = (part: (typeof parts)[number]) => (
    <PartCell key={part.id} locale={locale} part={part} image={part.image} meta={metaOf?.(part)} />
  );
  return (
    <SheetFrame
      shown={parts.filter((part) => part.image).map(cell)}
      plain={parts.filter((part) => !part.image).map(cell)}
    />
  );
}
