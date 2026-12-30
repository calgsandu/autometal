import { ViewTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { breakable } from "./name";

export type TypeItem = {
  slug: string;
  href: string;
  name: string;
  count: number;
  /** Piesa decupată stă direct în fața peretelui. */
  cut: string | null;
  /** Fără decupaj: o poză pe fundal alb, înmulțită cu peretele, deci albul ei dispare. */
  photo: string | null;
};

/** O categorie: piesa care o reprezintă, așezată pe podea, și numele ei. */
export function Tile({
  item,
  place = "bay",
  sizes,
  eager = false,
}: {
  item: TypeItem;
  /** „wall” = în fața peretelui mare, „lead” = cea din mijloc, „bay” = pe locul ei de parcare. */
  place?: "lead" | "wall" | "bay";
  sizes: string;
  /** Piesele din primul ecran: poza pornește odată cu pagina. */
  eager?: boolean;
}) {
  const { cut, photo } = item;
  const inFront = place !== "bay";
  const image = {
    fill: true,
    sizes,
    loading: eager ? "eager" : "lazy",
    decoding: eager ? "sync" : "async",
  } as const;
  return (
    <Link href={item.href} className="group block">
      <span className={`block ${inFront ? "relative" : "v-bay"}`}>
        <ViewTransition name={`categorie-${item.slug}`} share="drum" default="none">
          <span className={`relative block ${place === "lead" ? "aspect-[16/10]" : inFront ? "aspect-[4/3]" : "mx-[11%] aspect-[4/3]"}`}>
            {cut ? (
              <Image {...image} src={cut} alt="" className="v-lift v-spare-cut object-contain object-bottom" />
            ) : photo ? (
              <span className="absolute -inset-x-[14%] -bottom-[4%] top-[12%] block mix-blend-multiply">
                <Image {...image} src={photo} alt="" className="object-contain" />
              </span>
            ) : null}
          </span>
        </ViewTransition>
      </span>
      <span
        className={`flex flex-wrap items-baseline gap-x-2 leading-tight ${inFront ? "h-[3rem] content-start pt-3 md:h-[4.6rem] md:pt-6" : "pt-2 md:pt-3"}`}
      >
        <span
          className={`min-w-0 wrap-anywhere font-semibold tracking-[-0.02em] transition-colors group-hover:text-(--c-accent) ${place === "lead" ? "md:text-3xl md:leading-none" : "md:text-xl md:leading-tight"}`}
        >
          {breakable(item.name)}
        </span>
        <span className="text-(--c-muted) max-md:text-sm">{item.count}</span>
      </span>
    </Link>
  );
}
