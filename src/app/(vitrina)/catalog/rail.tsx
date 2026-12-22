"use client";

import { useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { catalogCopy, type CatalogLocale } from "@/lib/vitrina/i18n";
import { ArrowButton, useOverflow } from "./strip";

gsap.registerPlugin(ScrollTrigger, useGSAP);

export type RailItem = { name: string; count: string; href: string; slug: string };

/**
 * Categoriile atârnă pe o șină, ca panourile într-o vopsitorie: șina merge
 * odată cu pagina, iar piesele se înclină ușor după viteza derulării.
 */
export function Rail({ items, label, locale }: { items: RailItem[]; label: string; locale: CatalogLocale }) {
  const copy = catalogCopy(locale).common;
  const track = useRef<HTMLUListElement>(null);
  const cut = useOverflow(track);
  const move = (direction: 1 | -1) =>
    track.current!.scrollBy({ left: direction * track.current!.clientWidth * 0.75, behavior: "smooth" });

  useGSAP(
    () => {
      const list = track.current!;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const hung = gsap.utils.toArray<HTMLElement>("[data-hung]", list);
      let last = list.scrollLeft;
      const swing = (speed: number) => {
        const angle = gsap.utils.clamp(-3.5, 3.5, speed);
        if (Math.abs(angle) < 0.3) return;
        gsap.to(hung, { rotation: angle, duration: 0.5, ease: "power2.out", overwrite: true });
        gsap.to(hung, { rotation: 0, duration: 1.4, ease: "sine.inOut", delay: 0.4, stagger: 0.02 });
      };
      const onScroll = () => {
        swing((list.scrollLeft - last) * 0.15);
        last = list.scrollLeft;
      };
      list.addEventListener("scroll", onScroll, { passive: true });
      // Doar cu mouse-ul: pe ecranele tactile șina se împinge cu degetul.
      const media = gsap.matchMedia();
      media.add("(hover: hover)", () => {
        gsap.fromTo(
          list,
          { scrollLeft: 0 },
          {
            scrollLeft: () => list.scrollWidth - list.clientWidth,
            ease: "none",
            scrollTrigger: { trigger: list, start: "top 75%", end: "bottom 15%", scrub: 0.6, invalidateOnRefresh: true },
          },
        );
      });
      media.add("(hover: none)", () => {
        ScrollTrigger.create({
          trigger: list,
          start: "top bottom",
          end: "bottom top",
          onUpdate: (self) => swing(self.getVelocity() * -0.0012),
        });
      });
      return () => list.removeEventListener("scroll", onScroll);
    },
    { scope: track },
  );

  return (
    <div className="relative">
      <div aria-hidden className="v-beam absolute inset-x-0 top-0" />
      <ul
        ref={track}
        aria-label={label}
        className="relative flex gap-5 overflow-x-auto px-5 pb-4 [scrollbar-width:none] sm:px-8 md:gap-9 md:pb-6 lg:gap-12 [&::-webkit-scrollbar]:hidden"
      >
        {items.map((item) => (
          <li key={item.href} className="w-36 shrink-0 md:w-60 lg:w-80">
            <Link href={item.href} className="group block">
              <span data-hung className="flex h-36 origin-top flex-col items-center md:h-60 lg:h-80">
                {/* Cele două sârme de care atârnă piesa. */}
                <span aria-hidden className="mt-3 flex h-7 w-1/3 shrink-0 justify-between md:h-10 lg:h-14">
                  <span className="w-px bg-[#59626f]" />
                  <span className="w-px bg-[#59626f]" />
                </span>
                <span className="relative w-full flex-1">
                  <Image
                    src={`/vitrina/piese/${item.slug}.webp`}
                    alt=""
                    fill
                    unoptimized
                    className="object-contain object-top drop-shadow-[0_14px_12px_rgba(18,26,43,0.3)]"
                  />
                </span>
              </span>
              <span className="mt-2 flex items-baseline justify-between gap-x-3 max-md:flex-col md:mt-3">
                <span className="v-display text-2xl underline decoration-transparent decoration-2 underline-offset-4 transition-colors group-hover:decoration-(--c-accent) lg:text-3xl">
                  {item.name}
                </span>
                <span className="text-(--c-muted)">{item.count}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {cut.left ? (
        <ArrowButton side="left" label={copy.back} onClick={() => move(-1)} className="absolute left-3 top-20 md:top-36 lg:top-48" />
      ) : null}
      {cut.right ? (
        <ArrowButton side="right" label={copy.forward} onClick={() => move(1)} className="absolute right-3 top-20 md:top-36 lg:top-48" />
      ) : null}
    </div>
  );
}
