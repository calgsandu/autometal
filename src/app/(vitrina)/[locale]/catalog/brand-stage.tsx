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

/** Câte coloane lasă ultimul rând cel mai plin; la egalitate, prima din listă. */
function columns(count: number, options: number[]) {
  const empty = (option: number) => (option - (count % option)) % option;
  return options.reduce((best, option) => (empty(option) < empty(best) ? option : best));
}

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

  const grid = {
    "--tel": columns(brands.length, [4, 3]),
    "--tab": columns(brands.length, [6, 7, 8, 5]),
    "--lat": columns(brands.length, title ? [6, 5, 4] : [8, 7, 6]),
  } as CSSProperties;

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

      <ul
        style={grid}
        className={`grid auto-rows-fr grid-cols-[repeat(var(--tel),minmax(0,1fr))] sm:grid-cols-[repeat(var(--tab),minmax(0,1fr))] lg:grid-cols-[repeat(var(--lat),minmax(0,1fr))] ${title ? "lg:pr-(--side)" : ""}`}
      >
        {brands.map((entry, index) => {
          const show = () => (entry.car ? setWanted(index) : undefined);
          return (
            <li key={entry.slug}>
              <Link
                href={entry.href}
                onPointerEnter={(event) => event.pointerType === "mouse" && show()}
                onFocus={show}
                className="v-press group flex h-full items-center justify-center rounded-(--corner) px-1 py-2 text-center text-sm font-medium leading-none text-(--c-ink-2) md:text-base md:leading-none"
              >
                {/* Aceeași căsuță pentru toate; unde nu e emblemă, numele încape tot în ea. */}
                <span className="flex aspect-[3/2] w-full max-w-28 flex-col">
                  <span className="v-schelet v-schelet-sigla relative block w-full flex-1">
                    {entry.logo ? (
                      <Photo src={entry.logo} alt="" fill sizes="112px" className="v-lift object-contain" />
                    ) : entry.car ? (
                      <Photo src={entry.car.src} alt="" fill sizes="112px" className="v-lift object-contain object-bottom" />
                    ) : null}
                  </span>
                  <span className={entry.logo ? "sr-only" : "pt-1.5 transition-colors group-hover:text-(--c-accent)"}>{entry.name}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
