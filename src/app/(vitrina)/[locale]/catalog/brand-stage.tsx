"use client";

import { useState, type CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import type { CarCut } from "@/lib/vitrina/images";
import { Photo } from "./photo";

export type BrandItem = {
  slug: string;
  name: string;
  href: string;
  logo: string | null;
  car: CarCut | null;
};

/**
 * Mărcile, doar cu emblema lor; numele se scrie unde emblema lipsește. Pe ecranul lat,
 * lângă ele e un perete vopsit pe care intră mașina mărcii de sub mouse.
 */
export function BrandStage({ brands, title }: { brands: BrandItem[]; title?: string }) {
  const start = Math.max(0, brands.findIndex((brand) => brand.car));
  const [wanted, setWanted] = useState(start);
  // Mașina nouă intră abia după ce i s-a încărcat poza, ca peretele să nu rămână gol.
  const [shown, setShown] = useState(start);
  const brand = brands[shown];
  const next = wanted === shown ? null : brands[wanted].car;
  const sizes = "42vw";

  /** Câte mărci din față iau două locuri, ca ultimul rând să fie plin. */
  const wide = (columns: number) => (columns - (brands.length % columns)) % columns;

  return (
    <div className={title ? "grid lg:grid-cols-[5fr_7fr] lg:gap-x-10" : ""}>
      {title ? <h2 className="v-display v-h2 mb-6 lg:col-span-2 lg:mb-12 lg:pl-(--side)">{title}</h2> : null}
      {title ? (
        // O bucată din același perete: pornește din marginea ecranului, cu mașina pe podea.
        <div className="v-blue v-painted hidden [--floor:3.6rem] lg:block">
          <p className="v-display pl-(--side) pt-10 text-6xl leading-none">{brand.name}</p>
          {brand.car ? (
            <span
              key={brand.slug}
              className="v-enter v-schelet v-schelet-masina absolute bottom-[1.3rem] left-(--side) right-8 aspect-[4/3]"
              style={{ "--face": brand.car.face } as CSSProperties}
            >
              <span aria-hidden className="v-shadow" />
              <Photo src={brand.car.src} alt="" fill sizes={sizes} className="object-contain object-bottom" />
            </span>
          ) : null}
          {next ? (
            <Image
              key={next.src}
              src={next.src}
              alt=""
              fill
              sizes={sizes}
              loading="eager"
              className="invisible"
              onLoad={() => setShown(wanted)}
              onError={() => setShown(wanted)}
            />
          ) : null}
        </div>
      ) : null}

      <ul className={`grid grid-cols-4 gap-x-2 gap-y-1 sm:grid-cols-6 ${title ? "lg:pr-(--side)" : "lg:grid-cols-8"}`}>
        {brands.map((entry, index) => {
          const show = () => (entry.car ? setWanted(index) : undefined);
          const big = index < wide(title ? 6 : 8);
          return (
            <li
              key={entry.slug}
              className={`${index < wide(4) ? "max-sm:col-span-2" : ""} ${index < wide(6) ? "sm:max-lg:col-span-2" : ""} ${big ? "lg:col-span-2" : ""}`}
            >
              <Link
                href={entry.href}
                onPointerEnter={(event) => event.pointerType === "mouse" && show()}
                onFocus={show}
                className="v-press group flex h-full flex-col items-center justify-center gap-1 rounded-(--corner) px-2 py-3 text-center text-sm font-medium leading-tight text-(--c-ink-2) md:py-5 md:text-base md:leading-tight"
              >
                <span className={`v-schelet v-schelet-sigla relative block w-full ${entry.logo ? "h-10 md:h-14" : "h-7 md:h-9"} ${big ? "lg:h-20" : ""}`}>
                  {entry.logo ? (
                    <Photo src={entry.logo} alt="" fill sizes="(min-width: 1024px) 200px, 112px" className="v-lift object-contain" />
                  ) : entry.car ? (
                    <Photo src={entry.car.src} alt="" fill sizes="112px" className="v-lift object-contain object-bottom" />
                  ) : null}
                </span>
                <span className={entry.logo ? "sr-only" : "transition-colors group-hover:text-(--c-accent)"}>{entry.name}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
