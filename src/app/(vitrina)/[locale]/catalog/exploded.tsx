"use client";

import { useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { Photo } from "./photo";

gsap.registerPlugin(ScrollTrigger, useGSAP);

export type CategoryItem = { name: string; count: string; href: string; slug: string };

type Point = [x: number, y: number];
type Spot = { out: Point; line: Point };

/**
 * Unde stă fiecare piesă pe dubă (procente din poza dubei) și unde ajunge după ce iese:
 * centrul ei și de unde îi pornește linia, în procente din scenă. Pe ecranele late stau
 * câte cinci sus și jos; pe telefon, pe două rânduri sus și jos, iar liniile rândului de
 * la margine trec printre piesele celuilalt. Fără `narrow` = nu apare pe telefon.
 */
const SPREAD: Record<string, { on: Point; wide: Spot; narrow?: Spot }> = {
  "p14921-1w": { on: [28, 67], wide: { out: [14, 11], line: [17, 22.3] }, narrow: { out: [19, 26], line: [22, 34.5] } },
  "p14911-1w": { on: [50, 66], wide: { out: [32, 11], line: [34, 22.3] }, narrow: { out: [33, 8.5], line: [45, 16] } },
  "p14952-1": { on: [67, 77], wide: { out: [50, 11], line: [51, 22.3] }, narrow: { out: [67, 8.5], line: [64, 17.2] } },
  "p14962-1": { on: [91.5, 76], wide: { out: [68, 11], line: [68.5, 22.3] }, narrow: { out: [82, 26], line: [84, 34.5] } },
  "p14981-1": { on: [98.5, 49], wide: { out: [86, 11], line: [84, 22.3] } },
  "p14903-1": { on: [22, 71], wide: { out: [14, 89], line: [17, 78.5] }, narrow: { out: [17, 74.5], line: [18, 66.2] } },
  "p14922-1": { on: [25.5, 82], wide: { out: [32, 89], line: [33, 81.5] }, narrow: { out: [30, 92], line: [33, 86] } },
  "p14902-1": { on: [31, 85.5], wide: { out: [50, 89], line: [48, 83] }, narrow: { out: [50, 74.5], line: [46, 69] } },
  "p14911-1m": { on: [58, 82.5], wide: { out: [68, 89], line: [66, 84] }, narrow: { out: [70, 92], line: [69, 87] } },
  "p14913-0": { on: [87, 73], wide: { out: [86, 89], line: [84, 78.5] }, narrow: { out: [83, 74.5], line: [83, 66.2] } },
};

/** Locul dubei în scenă, în procente: stânga, sus, lățime, înălțime. */
const VAN = { wide: [25, 29.9, 50, 40.2], narrow: [4, 36.2, 92, 27.6] } as const;
type Layout = keyof typeof VAN;

const onVan = ([x, y]: Point, layout: Layout): Point => {
  const [left, top, width, height] = VAN[layout];
  return [left + (x / 100) * width, top + (y / 100) * height];
};

/** O mașină se desface în piesele ei, ca în desenele din cataloagele de piese. */
export function Exploded({ items, image, label }: { items: Omit<CategoryItem, "count">[]; image: string; label: string }) {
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
            const out = spot[layout]?.out;
            // Ce se vede deja rămâne pe loc: nu se ascunde ca să iasă iar din mașină.
            if (!out || part.querySelector("img")!.getBoundingClientRect().top < window.innerHeight) return;
            const from = onVan(spot.on, layout);
            timeline.from(
              part,
              {
                x: () => ((from[0] - out[0]) / 100) * box.clientWidth,
                y: () => ((from[1] - out[1]) / 100) * box.clientHeight,
                scale: 0.35,
                autoAlpha: 0,
              },
              index * 0.03,
            );
            timeline.from(part.querySelector("[data-name]"), { autoAlpha: 0, duration: 0.25 }, 1.1);
          });
          timeline.from(box.querySelectorAll("line"), { opacity: 0, duration: 0.25 }, 1.1);
        },
      );
    },
    { scope: stage },
  );

  const parts = items.filter((item) => SPREAD[item.slug]);
  return (
    <div ref={stage} className="relative mx-auto aspect-[1000/1500] w-full max-w-[100rem] md:mt-4 md:aspect-[1000/560]">
      <div className="v-schelet v-schelet-duba absolute left-1/2 top-1/2 w-[92%] -translate-x-1/2 -translate-y-1/2 md:w-1/2">
        <div aria-hidden className="v-shadow v-shadow-floor" />
        <Photo src={image} alt="" width={1400} height={631} unoptimized className="relative h-auto w-full" />
      </div>
      {(["narrow", "wide"] as const).map((layout) => (
        <svg
          key={layout}
          aria-hidden
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className={`absolute inset-0 size-full ${layout === "wide" ? "max-md:hidden" : "md:hidden"}`}
        >
          {parts.map((item) => {
            const spot = SPREAD[item.slug][layout];
            if (!spot) return null;
            const [x1, y1] = spot.line;
            const [x2, y2] = onVan(SPREAD[item.slug].on, layout);
            const ends = { x1, y1, x2, y2, vectorEffect: "non-scaling-stroke" } as const;
            return (
              <g key={item.slug}>
                {/* Conturul alb ține linia vizibilă peste bara și roțile negre. */}
                <line {...ends} className="stroke-white" strokeWidth={4} />
                <line {...ends} className="stroke-(--c-accent)" strokeWidth={hot === item.slug ? 4 : 1.5} />
                {/* Linie de lungime zero cu capăt rotund: punct care nu se turtește odată cu scena. */}
                <line {...ends} x1={x2} y1={y2} className="stroke-white" strokeWidth={12} strokeLinecap="round" />
                <line {...ends} x1={x2} y1={y2} className="stroke-(--c-accent)" strokeWidth={8} strokeLinecap="round" />
              </g>
            );
          })}
        </svg>
      ))}
      <ul aria-label={label}>
        {parts.map((item) => {
          const { wide, narrow } = SPREAD[item.slug];
          const place = {
            "--x": `${narrow?.out[0]}%`,
            "--y": `${narrow?.out[1]}%`,
            "--wide-x": `${wide.out[0]}%`,
            "--wide-y": `${wide.out[1]}%`,
          } as CSSProperties;
          return (
            <li
              key={item.slug}
              data-part={item.slug}
              className={`absolute left-(--x) top-(--y) -ml-[14%] w-[28%] md:left-(--wide-x) md:top-(--wide-y) md:-ml-[6.75%] md:w-[13.5%] ${narrow ? "" : "max-md:hidden"}`}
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
                <span className="v-schelet v-schelet-tabla relative block w-full">
                  <Photo
                    src={`/vitrina/piese/${item.slug}.webp`}
                    alt=""
                    width={720}
                    height={400}
                    sizes="(min-width: 768px) 14vw, 28vw"
                    className="w-full object-contain drop-shadow-[0_6px_5px_rgba(18,26,43,0.28)] transition-transform duration-300 group-hover:scale-108 max-md:h-[14vw] md:max-h-[7.8vw] 2xl:max-h-28 md:drop-shadow-[0_12px_10px_rgba(18,26,43,0.28)]"
                  />
                </span>
                <span data-name className="text-balance text-sm font-semibold leading-tight tracking-[-0.02em] transition-colors group-hover:text-(--c-accent) max-md:min-h-[2lh] lg:text-lg lg:leading-tight">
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
