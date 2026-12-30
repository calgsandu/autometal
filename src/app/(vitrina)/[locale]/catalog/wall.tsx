"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { catalogCopy, type CatalogLocale } from "@/lib/vitrina/i18n";
import { Photo } from "./photo";
import { SHELF, type ShelfGroup } from "./shelf";
import { ArrowButton, useOverflow } from "./strip";

gsap.registerPlugin(ScrollTrigger, useGSAP);

export type WallGroup = Pick<ShelfGroup, "id" | "at" | "outline"> & { name: string; href: string };

/**
 * Peretele din magazin, ca un mic catalog: te depărtezi de el odată cu derularea, iar
 * fiecare grup de piese are eticheta lui, care duce la modelul sau la categoria de pe ea.
 */
export function Wall({ locale, groups }: { locale: CatalogLocale; groups: WallGroup[] }) {
  const copy = catalogCopy(locale);
  const root = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const cut = useOverflow(scroller);
  /** Grupul de sub mouse: restul raftului se stinge. */
  const [lit, setLit] = useState<string | null>(null);

  useGSAP(
    () => {
      // Pe telefon pornim din mijlocul raftului: săgețile apar în ambele părți.
      const element = scroller.current!;
      const start = groups.find((group) => group.id === "sprinter") ?? groups[0];
      element.scrollLeft = (start.at[0] / SHELF.width) * element.scrollWidth - element.clientWidth / 2;
      const media = gsap.matchMedia();
      media.add("(min-width: 768px) and (prefers-reduced-motion: no-preference)", () => {
        // Ce se vede deja rămâne pe loc: nu se ascunde ca să apară iar.
        if (element.getBoundingClientRect().top < window.innerHeight) return;
        gsap
          .timeline({
            defaults: { ease: "none" },
            scrollTrigger: { trigger: scroller.current, start: "top 95%", end: "center 56%", scrub: 0.6 },
          })
          .fromTo("[data-photo]", { scale: 2.1 }, { scale: 1, duration: 1, ease: "power1.out" })
          .fromTo("[data-tag]", { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.18, stagger: 0.02 }, 0.74);
      });
    },
    { scope: root },
  );

  const move = (direction: 1 | -1) =>
    scroller.current!.scrollBy({
      left: direction * scroller.current!.clientWidth * 0.75,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });

  return (
    <section ref={root} className="pb-14 md:pb-32">
      <h2 className="v-display v-h2 v-side">{copy.story.pick}</h2>
      <div className="relative mt-5 md:mx-(--side) md:mt-10">
        <div
          ref={scroller}
          className="relative overflow-x-auto [scrollbar-width:none] md:overflow-hidden md:rounded-(--panel) [&::-webkit-scrollbar]:hidden"
        >
          <div data-photo className="v-schelet relative h-[19rem] origin-[36%_24%] md:h-auto" style={{ aspectRatio: `${SHELF.width} / ${SHELF.height}` }}>
            <Photo src={SHELF.src} alt={copy.story.wallAlt} fill sizes="(min-width: 768px) 94vw, 45rem" className="object-cover" />
            <svg aria-hidden viewBox={`0 0 ${SHELF.width} ${SHELF.height}`} className="absolute inset-0 size-full">
              <defs>
                <filter id="raft-margine" x="-10%" y="-10%" width="120%" height="120%">
                  <feGaussianBlur stdDeviation="9" />
                </filter>
                {groups.map((entry) => (
                  <mask key={entry.id} id={`raft-${entry.id}`}>
                    <rect width="100%" height="100%" fill="#fff" />
                    <polygon points={entry.outline} fill="#000" filter="url(#raft-margine)" />
                  </mask>
                ))}
              </defs>
              {groups.map((entry) => (
                <rect
                  key={entry.id}
                  width="100%"
                  height="100%"
                  mask={`url(#raft-${entry.id})`}
                  className={`fill-(--c-deep) transition-opacity duration-300 ${lit === entry.id ? "opacity-70" : "opacity-0"}`}
                />
              ))}
            </svg>
            <ul>
              {groups.map((entry) => {
                const left = `${(entry.at[0] / SHELF.width) * 100}%`;
                const top = `${(entry.at[1] / SHELF.height) * 100}%`;
                return (
                  // Cu cât e mai aproape de margine, cu atât eticheta alunecă spre mijloc:
                  // nu iese din poză nici cel mai lung cuvânt.
                  <li key={entry.id} className="absolute" style={{ left, top, translate: `-${left} -50%` }}>
                    <Link
                      data-tag
                      href={entry.href}
                      onPointerEnter={(event) => event.pointerType === "mouse" && setLit(entry.id)}
                      onPointerLeave={() => setLit(null)}
                      onFocus={() => setLit(entry.id)}
                      onBlur={() => setLit(null)}
                      className={`relative block whitespace-nowrap rounded-lg px-2.5 py-1.5 text-sm font-semibold before:absolute before:-inset-1.5 shadow-[0_3px_14px_rgb(5_12_32/0.3)] transition-colors md:px-4 md:py-2.5 md:text-lg ${
                        lit === entry.id ? "bg-(--c-accent) text-white" : "bg-white text-(--c-ink)"
                      }`}
                    >
                      {entry.name}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
        {cut.left ? (
          <ArrowButton side="left" label={copy.common.back} onClick={() => move(-1)} className="absolute left-3 top-4 md:hidden" />
        ) : null}
        {cut.right ? (
          <ArrowButton side="right" label={copy.common.forward} onClick={() => move(1)} className="absolute right-3 top-4 md:hidden" />
        ) : null}
      </div>
    </section>
  );
}
