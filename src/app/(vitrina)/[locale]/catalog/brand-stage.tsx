"use client";

import { useState, type CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import type { CarCut } from "@/lib/vitrina/images";

export type BrandItem = {
  slug: string;
  name: string;
  href: string;
  /** „12 modele” sau, într-o categorie, „34 de piese”. */
  note: string;
  logo: string | null;
  car: CarCut | null;
};

/**
 * Mărcile, cu emblema lor. Pe ecranul lat, lângă ele e un perete vopsit pe care intră
 * mașina mărcii de sub mouse; pe telefon rămân doar emblemele.
 */
export function BrandStage({
  brands,
  title,
  noted,
}: {
  brands: BrandItem[];
  title?: string;
  /** Scrie nota și sub fiecare emblemă. */
  noted: boolean;
}) {
  const start = Math.max(0, brands.findIndex((brand) => brand.car));
  const [wanted, setWanted] = useState(start);
  // Mașina nouă intră abia după ce i s-a încărcat poza, ca peretele să nu rămână gol.
  const [shown, setShown] = useState(start);
  const brand = brands[shown];
  const next = wanted === shown ? null : brands[wanted].car;
  const sizes = "42vw";

  return (
    <div className={title ? "grid gap-6 lg:grid-cols-[5fr_7fr] lg:gap-14" : ""}>
      {title ? (
        <div className="lg:flex lg:flex-col">
          <h2 className="v-display v-h2">{title}</h2>
          <div className="v-paint relative mt-8 hidden flex-1 overflow-hidden rounded-3xl text-white lg:block">
            <p className="p-8">
              <span className="v-display block text-5xl leading-none">{brand.name}</span>
              <span className="mt-2 block text-xl text-white/90">{brand.note}</span>
            </p>
            {brand.car ? (
              <span
                key={brand.slug}
                className="v-enter absolute inset-x-6 bottom-6 top-28"
                style={{ "--face": brand.car.face } as CSSProperties}
              >
                <span aria-hidden className="v-shadow" />
                <Image src={brand.car.src} alt="" fill sizes={sizes} className="object-contain object-bottom" />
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
        </div>
      ) : null}

      <ul className={`grid grid-cols-4 gap-x-2 gap-y-1 sm:grid-cols-6 ${title ? "lg:grid-cols-5" : "lg:grid-cols-8"}`}>
        {brands.map((entry, index) => {
          const show = () => (entry.car ? setWanted(index) : undefined);
          return (
            <li key={entry.slug}>
              <Link
                href={entry.href}
                onPointerEnter={(event) => event.pointerType === "mouse" && show()}
                onFocus={show}
                className="v-press group flex h-full flex-col items-center gap-2 rounded-lg px-1 py-3 text-center text-sm font-medium leading-tight text-(--c-ink-2) md:gap-3 md:py-5 md:text-base md:leading-tight"
              >
                <span className="relative block h-9 w-full md:h-12">
                  {entry.logo ? (
                    <Image src={entry.logo} alt="" fill sizes="112px" className="v-lift object-contain" />
                  ) : entry.car ? (
                    <Image src={entry.car.src} alt="" fill sizes="112px" className="v-lift object-contain object-bottom" />
                  ) : null}
                </span>
                <span>
                  <span className="block transition-colors group-hover:text-(--c-accent)">{entry.name}</span>
                  {noted ? <span className="mt-0.5 block text-sm font-normal text-(--c-muted) md:mt-1">{entry.note}</span> : null}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
