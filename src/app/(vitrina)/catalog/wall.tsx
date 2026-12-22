"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { catalogCopy, catalogHref, type CatalogLocale } from "@/lib/vitrina/i18n";
import { SHELF, type ShelfGroup } from "./shelf";
import { ArrowButton, Strip, useOverflow } from "./strip";

gsap.registerPlugin(ScrollTrigger, useGSAP);

export type WallGroup = Pick<ShelfGroup, "id" | "at" | "outline"> & {
  name: string;
  href: string;
  /** `car` lipsește unde ar repeta numele grupului. */
  parts: { id: string; code: string; title: string; car: string | null; image: string }[];
};

/**
 * Peretele din magazin, ca un mic catalog: te depărtezi de el odată cu derularea,
 * apoi alegi un grup de piese și le vezi dedesubt.
 */
export function Wall({ locale, groups }: { locale: CatalogLocale; groups: WallGroup[] }) {
  const copy = catalogCopy(locale);
  const root = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const cut = useOverflow(scroller);
  const [chosen, setChosen] = useState(Math.max(0, groups.findIndex((group) => group.id === "sprinter")));
  const [lit, setLit] = useState<number | null>(null);
  const [touched, setTouched] = useState(false);
  const spot = lit ?? (touched ? chosen : null);
  const group = groups[chosen];

  useGSAP(
    () => {
      // Pe telefon pornim din mijlocul raftului: săgețile apar în ambele părți.
      const element = scroller.current!;
      element.scrollLeft = (group.at[0] / SHELF.width) * element.scrollWidth - element.clientWidth / 2;
      const media = gsap.matchMedia();
      media.add("(min-width: 768px) and (prefers-reduced-motion: no-preference)", () => {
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

  const smooth = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : ("smooth" as const);
  const move = (direction: 1 | -1) =>
    scroller.current!.scrollBy({ left: direction * scroller.current!.clientWidth * 0.75, behavior: smooth() });
  const choose = (index: number) => {
    setChosen(index);
    setTouched(true);
    const element = scroller.current!;
    element.scrollTo({
      left: (groups[index].at[0] / SHELF.width) * element.scrollWidth - element.clientWidth / 2,
      behavior: smooth(),
    });
  };

  return (
    <div ref={root}>
      <div className="relative">
        <div
          ref={scroller}
          className="relative overflow-x-auto [scrollbar-width:none] md:overflow-hidden [&::-webkit-scrollbar]:hidden"
        >
          <div data-photo className="relative h-[19rem] origin-[36%_24%] md:h-auto" style={{ aspectRatio: `${SHELF.width} / ${SHELF.height}` }}>
            <Image src={SHELF.src} alt={copy.story.wallAlt} fill sizes="(min-width: 768px) 100vw, 45rem" className="object-cover" />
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
              {groups.map((entry, index) => (
                <rect
                  key={entry.id}
                  width="100%"
                  height="100%"
                  mask={`url(#raft-${entry.id})`}
                  className={`fill-(--c-deep) transition-opacity duration-300 ${spot === index ? "opacity-70" : "opacity-0"}`}
                />
              ))}
            </svg>
            <div role="group" aria-label={copy.story.pick}>
              {groups.map((entry, index) => (
                <span
                  key={entry.id}
                  className="absolute -translate-x-1/2 -translate-y-1/2"
                  style={{ left: `${(entry.at[0] / SHELF.width) * 100}%`, top: `${(entry.at[1] / SHELF.height) * 100}%` }}
                >
                  <button
                    type="button"
                    data-tag
                    aria-pressed={touched && index === chosen}
                    onClick={() => choose(index)}
                    onPointerEnter={(event) => event.pointerType === "mouse" && setLit(index)}
                    onPointerLeave={() => setLit(null)}
                    onFocus={() => setLit(index)}
                    onBlur={() => setLit(null)}
                    className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 text-base font-semibold md:px-4 md:py-2.5 md:text-lg shadow-[0_3px_14px_rgb(5_12_32/0.45)] transition-colors ${
                      index === (spot ?? chosen) ? "bg-(--c-accent) text-white" : "bg-white text-(--c-ink)"
                    }`}
                  >
                    {entry.name}
                  </button>
                </span>
              ))}
            </div>
          </div>
        </div>
        {cut.left ? (
          <ArrowButton side="left" label={copy.common.back} onClick={() => move(-1)} className="absolute left-3 top-4 md:hidden" />
        ) : null}
        {cut.right ? (
          <ArrowButton side="right" label={copy.common.forward} onClick={() => move(1)} className="absolute right-3 top-4 md:hidden" />
        ) : null}
      </div>

      <div className="mx-auto max-w-7xl px-5 pb-10 pt-6 sm:px-8 md:pb-20 md:pt-12">
        <div aria-live="polite" className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <h3 className="v-display text-3xl leading-none md:text-5xl">{group.name}</h3>
          <Link href={group.href} className="rounded-lg bg-white/12 px-4 py-2.5 font-semibold transition-colors hover:bg-white/20 md:px-5 md:py-3 md:text-lg">
            {copy.story.all}
          </Link>
        </div>
        <Strip
          key={group.id}
          locale={locale}
          className="-mx-5 mt-5 [--arrow-y:4rem] md:[--arrow-y:5rem] sm:-mx-8 lg:mx-0"
          listClassName="gap-2.5 px-5 sm:px-8 md:gap-3 lg:grid lg:grid-cols-6 lg:px-0"
        >
          {group.parts.map((part) => (
            <li key={part.id} className="w-36 shrink-0 md:w-44 lg:w-auto">
              <Link href={catalogHref(locale, `/piesa/${part.id}`)} className="group block">
                <span className="relative block aspect-[11/10] overflow-hidden rounded-lg bg-white transition-shadow group-hover:shadow-[0_0_0_3px_#7fa0ff]">
                  <Image src={part.image} alt="" fill sizes="200px" className="object-contain p-3" />
                </span>
                <span className="mt-2.5 line-clamp-2 block font-semibold leading-snug">{part.title}</span>
                {part.car ? <span className="mt-0.5 block text-sm text-white/75 md:text-[0.9375rem]">{part.car}</span> : null}
              </Link>
            </li>
          ))}
        </Strip>
      </div>
    </div>
  );
}
