"use client";

// ponytail: variante de ales pentru secțiunea de categorii; după alegere rămâne una singură și fișierul dispare.
import { useRef, useState, type CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import type { CatalogLocale } from "@/lib/vitrina/i18n";
import { Rail, type RailItem } from "./rail";

gsap.registerPlugin(ScrollTrigger, useGSAP);

type Props = { items: RailItem[]; label: string; locale: CatalogLocale };
const photo = (slug: string) => `/vitrina/piese/${slug}.webp`;

export function Variants(props: Props) {
  const [shown, setShown] = useState<"0" | "1" | "2" | "3">("1");
  return (
    <div>
      <div className="mx-auto mb-5 flex max-w-7xl flex-wrap gap-1.5 px-5 sm:px-8 md:mb-8 md:gap-2">
        {(["0", "1", "2", "3"] as const).map((id) => (
          <button
            key={id}
            type="button"
            data-variant={id}
            aria-pressed={shown === id}
            onClick={() => setShown(id)}
            className={`rounded-lg px-3 py-1.5 font-semibold max-md:text-sm md:px-4 md:py-2 ${shown === id ? "bg-(--c-ink) text-white" : "bg-white"}`}
          >
            {id === "0" ? "Șina de acum" : `Varianta ${id}`}
          </button>
        ))}
      </div>
      {shown === "0" ? <Rail {...props} /> : null}
      {shown === "1" ? <Exploded {...props} /> : null}
      {shown === "2" ? <BigList {...props} /> : null}
      {shown === "3" ? <Mosaic {...props} /> : null}
    </div>
  );
}

type Point = [x: number, y: number];
type Spot = { out: Point; line: Point; width: number };

/**
 * Unde stă fiecare piesă pe dubă (procente din poza dubei) și unde ajunge după ce iese:
 * poziția, de unde îi pornește linia și lățimea, în procente din scenă. Pe telefon
 * piesele stau câte patru deasupra și dedesubt, pe ecranele late în jurul dubei.
 */
const SPREAD: Record<string, { on: Point; wide: Spot; narrow: Spot }> = {
  "p14971-1": { on: [32, 60], wide: { out: [15, 13], line: [16.5, 21.5], width: 17 }, narrow: { out: [37.5, 12], line: [38, 25], width: 21 } },
  "p41711-1w": { on: [58.5, 57.5], wide: { out: [50, 15], line: [50.5, 30.5], width: 17 }, narrow: { out: [62.5, 12], line: [62, 25], width: 21 } },
  "p41723-1d": { on: [90.5, 47.5], wide: { out: [85, 15], line: [83, 25.5], width: 18 }, narrow: { out: [87.5, 12], line: [86, 25], width: 21 } },
  "p23522-3": { on: [27.5, 67.5], wide: { out: [11, 47], line: [20, 49.5], width: 17 }, narrow: { out: [12.5, 12], line: [14, 25], width: 21 } },
  "p45113-1": { on: [88.5, 61.5], wide: { out: [89, 50], line: [81.5, 53], width: 15 }, narrow: { out: [87.5, 88], line: [87, 78], width: 18 } },
  "p23536-1": { on: [22.5, 70], wide: { out: [15, 83], line: [19.5, 80], width: 18 }, narrow: { out: [12.5, 88], line: [14, 78], width: 21 } },
  "p14902-1": { on: [58.5, 77.5], wide: { out: [50, 87], line: [50.5, 82], width: 19 }, narrow: { out: [37.5, 88], line: [39, 80], width: 21 } },
  "p13735-1z": { on: [71.5, 71.5], wide: { out: [84, 84], line: [77.3, 77], width: 14 }, narrow: { out: [62.5, 88], line: [63, 78], width: 16 } },
};

/** Locul dubei în scenă, în procente: stânga, sus, lățime, înălțime. */
const VAN = { wide: [26.5, 30.1, 47, 39.8], narrow: [11, 30.6, 78, 38.8] } as const;
type Layout = keyof typeof VAN;

const onVan = ([x, y]: Point, layout: Layout): Point => {
  const [left, top, width, height] = VAN[layout];
  return [left + (x / 100) * width, top + (y / 100) * height];
};

/** Varianta 1: duba se desface în piese, ca în desenele din cataloagele de piese. */
function Exploded({ items, label }: Props) {
  const stage = useRef<HTMLDivElement>(null);
  const [hot, setHot] = useState<string | null>(null);

  useGSAP(
    () => {
      const box = stage.current!;
      gsap.matchMedia().add(
        { wide: "(min-width: 768px)", narrow: "(max-width: 767px)", moving: "(prefers-reduced-motion: no-preference)" },
        ({ conditions }) => {
          if (!conditions!.moving) return;
          const layout: Layout = conditions!.wide ? "wide" : "narrow";
          const timeline = gsap.timeline({
            defaults: { ease: "power2.inOut", duration: 1 },
            scrollTrigger: {
              trigger: box,
              start: "top 75%",
              end: () => (layout === "wide" ? "bottom 92%" : "center 52%"),
              scrub: 0.7,
              invalidateOnRefresh: true,
            },
          });
          box.querySelectorAll<HTMLElement>("[data-part]").forEach((part, index) => {
            const spot = SPREAD[part.dataset.part!];
            const from = onVan(spot.on, layout);
            const { out } = spot[layout];
            timeline.from(
              part,
              {
                x: () => ((from[0] - out[0]) / 100) * box.clientWidth,
                y: () => ((from[1] - out[1]) / 100) * box.clientHeight,
                scale: 0.35,
                autoAlpha: 0,
              },
              index * 0.06,
            );
          });
          timeline.from(box.querySelectorAll("[data-name]"), { autoAlpha: 0, duration: 0.25 }, 1.1);
          timeline.from(box.querySelectorAll("line"), { opacity: 0, duration: 0.25 }, 1.1);
        },
      );
    },
    { scope: stage },
  );

  const parts = items.filter((item) => SPREAD[item.slug]);
  return (
    <div ref={stage} className="relative mx-auto aspect-[1000/920] w-full max-w-[90rem] md:aspect-[1000/540]">
      <Image
        src="/vitrina/masini/t4.webp"
        alt=""
        width={1400}
        height={640}
        unoptimized
        className="absolute left-1/2 top-1/2 h-auto w-[78%] -translate-x-1/2 -translate-y-1/2 md:w-[47%]"
      />
      {(["narrow", "wide"] as const).map((layout) => (
        <svg
          key={layout}
          aria-hidden
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className={`absolute inset-0 size-full ${layout === "wide" ? "max-md:hidden" : "md:hidden"}`}
        >
          {parts.map((item) => {
            const [x1, y1] = SPREAD[item.slug][layout].line;
            const [x2, y2] = onVan(SPREAD[item.slug].on, layout);
            return (
              <line
                key={item.slug}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                vectorEffect="non-scaling-stroke"
                className={`transition-colors ${hot === item.slug ? "stroke-(--c-accent)" : "stroke-(--c-ink)/55"}`}
                strokeWidth={hot === item.slug ? 3 : 1.25}
              />
            );
          })}
        </svg>
      ))}
      <ul aria-label={label}>
        {parts.map((item) => {
          const { wide, narrow } = SPREAD[item.slug];
          const place = {
            "--x": `${narrow.out[0] - narrow.width / 2}%`,
            "--y": `${narrow.out[1]}%`,
            "--w": `${narrow.width}%`,
            "--wide-x": `${wide.out[0] - wide.width / 2}%`,
            "--wide-y": `${wide.out[1]}%`,
            "--wide-w": `${wide.width}%`,
          } as CSSProperties;
          return (
            <li
              key={item.slug}
              data-part={item.slug}
              className="absolute left-(--x) top-(--y) w-(--w) md:left-(--wide-x) md:top-(--wide-y) md:w-(--wide-w)"
              style={place}
            >
              <Link
                href={item.href}
                onPointerEnter={() => setHot(item.slug)}
                onPointerLeave={() => setHot(null)}
                onFocus={() => setHot(item.slug)}
                onBlur={() => setHot(null)}
                className="group flex -translate-y-1/2 flex-col items-center gap-1.5 text-center md:gap-2"
              >
                <Image
                  src={photo(item.slug)}
                  alt=""
                  width={720}
                  height={400}
                  unoptimized
                  className="w-full object-contain drop-shadow-[0_6px_5px_rgba(18,26,43,0.28)] transition-transform duration-300 group-hover:scale-110 max-md:h-[13vw] md:max-h-36 md:drop-shadow-[0_12px_10px_rgba(18,26,43,0.28)]"
                />
                <span data-name className="v-display whitespace-nowrap text-base leading-none group-hover:text-(--c-accent) md:text-xl lg:text-2xl">
                  {item.name}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Varianta 2: numele mari, iar piesa numelui ales umple jumătatea cealaltă. */
function BigList({ items, label }: Props) {
  const [index, setIndex] = useState(0);
  return (
    <div className="v-steel -mt-2 text-white">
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

/** Varianta 3: plăci de tablă cu piesa mare, tăiată de margine. */
function Mosaic({ items, label }: Props) {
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
