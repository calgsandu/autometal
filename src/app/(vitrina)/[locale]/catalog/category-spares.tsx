"use client";

// Variantele 2 și 3 ale secțiunii de categorii, păstrate la cererea proprietarului.
// Nu sunt folosite; ca să revii la una, pune-o în page.tsx în locul lui <Exploded />.
import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import type { CategoryItem } from "./exploded";

type Props = { items: CategoryItem[]; label: string };
const photo = (slug: string) => `/vitrina/piese/${slug}.webp`;

/** Varianta 2. Numele mari, iar piesa numelui ales umple jumătatea cealaltă. */
export function BigList({ items, label }: Props) {
  const [index, setIndex] = useState(0);
  return (
    <div className="-mt-2 bg-(--c-deep) text-white">
      <div className="mx-auto max-w-7xl grid grid-cols-[1.15fr_1fr] gap-4 px-5 py-6 sm:px-8 md:grid-cols-[1fr_1.1fr] md:gap-12 md:py-16">
        <div className="relative order-2">
          {items.map((item, at) => (
            <Image
              key={item.slug}
              src={photo(item.slug)}
              alt=""
              fill
              unoptimized
              className={`object-contain drop-shadow-[0_24px_26px_rgba(0,0,0,0.55)] transition-[opacity,transform] duration-500 ${
                at === index ? "opacity-100" : at < index ? "-translate-y-10 opacity-0" : "translate-y-10 opacity-0"
              }`}
            />
          ))}
        </div>
        <ul aria-label={label}>
          {items.map((item, at) => (
            <li key={item.slug}>
              <Link
                href={item.href}
                ref={(node) => {
                  if (!node || window.matchMedia("(hover: hover)").matches) return;
                  // Pe telefon se aprinde rândul ajuns la mijlocul ecranului.
                  const watch = new IntersectionObserver(([entry]) => entry.isIntersecting && setIndex(at), {
                    rootMargin: "-50% 0px -49% 0px",
                  });
                  watch.observe(node);
                  return () => watch.disconnect();
                }}
                onPointerEnter={() => setIndex(at)}
                onFocus={() => setIndex(at)}
                className={`flex items-baseline justify-between gap-4 border-b border-white/15! py-2 transition-colors ${
                  at === index ? "text-white" : "text-white/45"
                }`}
              >
                <span className="v-display whitespace-nowrap text-2xl leading-tight md:text-5xl md:leading-none lg:text-6xl">{item.name}</span>
                <span className="whitespace-nowrap text-white/70 max-md:hidden">{item.count}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

const TILES = [
  "col-span-2 row-span-2",
  "",
  "md:row-span-2",
  "max-md:col-span-2",
  "",
  "",
  "",
  "",
];

/** Varianta 3. Plăci de tablă cu piesa mare, tăiată de margine. */
export function Mosaic({ items, label }: Props) {
  return (
    <ul
      aria-label={label}
      className="mx-auto grid max-w-7xl auto-rows-[clamp(6rem,24vw,9rem)] grid-cols-3 gap-1.5 px-5 sm:px-8 md:auto-rows-[clamp(11rem,19vw,15rem)] md:grid-cols-4 md:gap-3"
    >
      {items.map((item, index) => (
        <li key={item.slug} className={TILES[index]}>
          <Link href={item.href} className="group relative block h-full overflow-hidden rounded-lg bg-[linear-gradient(160deg,#dfe4ea,#b9c2cc)]">
            <Image
              src={photo(item.slug)}
              alt=""
              fill
              unoptimized
              className="object-contain p-2 pb-8 drop-shadow-[0_10px_9px_rgba(18,26,43,0.35)] transition-transform duration-500 ease-out group-hover:scale-110 md:p-8 md:pb-16"
            />
            <span className="absolute inset-x-0 bottom-0 flex items-baseline justify-between gap-3 p-2 md:p-4 lg:p-5">
              <span className="v-display text-base leading-none md:text-2xl lg:text-4xl">{item.name}</span>
              <span className="text-(--c-muted) max-lg:hidden">{item.count}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
