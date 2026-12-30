"use client";

import { useRef, useState, type CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(ScrollTrigger, useGSAP);

export type CategoryItem = { name: string; count: string; href: string; slug: string };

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
  "p41723-1d": { on: [90.5, 47.5], wide: { out: [85, 15], line: [82.1, 27], width: 18 }, narrow: { out: [87.5, 12], line: [86, 25], width: 21 } },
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

/** Categoriile: duba se desface în piese, ca în desenele din cataloagele de piese. */
export function Exploded({ items, label }: { items: CategoryItem[]; label: string }) {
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
          timeline.from(box.querySelectorAll("line, [data-dot]"), { opacity: 0, duration: 0.25 }, 1.1);
        },
      );
    },
    { scope: stage },
  );

  const parts = items.filter((item) => SPREAD[item.slug]);
  return (
    <div ref={stage} className="relative mx-auto aspect-[1000/920] w-full max-w-[100rem] md:mt-8 md:aspect-[1000/540]">
      <Image
        src="/vitrina/masini/t4-curat.webp"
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
                className="stroke-(--c-accent)"
                strokeWidth={hot === item.slug ? 4 : 1.5}
              />
            );
          })}
        </svg>
      ))}
      {/* Capătul liniei, pe mașină: un punct albastru cu margine albă. */}
      {(["narrow", "wide"] as const).map((layout) =>
        parts.map((item) => {
          const [left, top] = onVan(SPREAD[item.slug].on, layout);
          return (
            <span
              key={`${layout}-${item.slug}`}
              data-dot
              aria-hidden
              className={`absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-(--c-accent) ring-2 ring-white md:size-3 ${layout === "wide" ? "max-md:hidden" : "md:hidden"}`}
              style={{ left: `${left}%`, top: `${top}%` }}
            />
          );
        }),
      )}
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
                  src={`/vitrina/piese/${item.slug}.webp`}
                  alt=""
                  width={720}
                  height={400}
                  unoptimized
                  className="w-full object-contain drop-shadow-[0_6px_5px_rgba(18,26,43,0.28)] transition-transform duration-300 group-hover:scale-110 max-md:h-[13vw] md:max-h-36 md:drop-shadow-[0_12px_10px_rgba(18,26,43,0.28)]"
                />
                <span data-name className="whitespace-nowrap text-base font-semibold leading-none tracking-[-0.02em] group-hover:text-(--c-accent) md:text-xl lg:text-2xl">
                  {item.name}
                  <span className="mt-1.5 hidden text-base font-normal tracking-normal text-(--c-muted) lg:block">{item.count}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
