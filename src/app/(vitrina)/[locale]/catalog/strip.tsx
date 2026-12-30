"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { catalogCopy, type CatalogLocale } from "@/lib/vitrina/i18n";

/** Ce parte din conținut e tăiată la margini: spre stânga, spre dreapta. */
export function useOverflow(scroller: RefObject<HTMLElement | null>) {
  const [hidden, setHidden] = useState({ left: false, right: false });

  useEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const measure = () => {
      const end = element.scrollWidth - element.clientWidth;
      const next = { left: element.scrollLeft > 4, right: element.scrollLeft < end - 4 };
      setHidden((old) => (old.left === next.left && old.right === next.right ? old : next));
    };
    const size = new ResizeObserver(measure);
    size.observe(element);
    for (const child of element.children) size.observe(child);
    element.addEventListener("scroll", measure, { passive: true });
    return () => {
      size.disconnect();
      element.removeEventListener("scroll", measure);
    };
  }, [scroller]);

  return hidden;
}

export function ArrowButton({
  side,
  label,
  onClick,
  className = "",
}: {
  side: "left" | "right";
  label: string;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={`grid size-[max(2.75rem,40px)] shrink-0 place-items-center rounded-lg bg-white text-(--c-ink) shadow-[0_0_0_1px_rgb(13_23_48/0.1),0_4px_14px_rgb(13_23_48/0.16)] transition-[color,scale] hover:text-(--c-accent) active:scale-95 ${className}`}
    >
      <svg aria-hidden viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round">
        <path d={side === "left" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} />
      </svg>
    </button>
  );
}

/**
 * Bandă care se derulează în lateral. Când nu încape tot, marginea tăiată se
 * stinge și apare o săgeată: se vede că mai urmează ceva și în ce parte.
 */
export function Strip({
  locale,
  label,
  children,
  className = "",
  listClassName = "",
  fade,
}: {
  locale: CatalogLocale;
  label?: string;
  children: ReactNode;
  className?: string;
  listClassName?: string;
  /** Lățimea pe care se stinge marginea tăiată. */
  fade?: string;
}) {
  const copy = catalogCopy(locale).common;
  const list = useRef<HTMLUListElement>(null);
  const hidden = useOverflow(list);
  const width = fade ?? "4.5rem";

  // Tabul paginii deschise poate fi departe în dreapta: se aduce la mijloc.
  useLayoutEffect(() => {
    const element = list.current!;
    const active = element.querySelector("[aria-current]")?.getBoundingClientRect();
    if (!active) return;
    const strip = element.getBoundingClientRect();
    element.scrollLeft += active.left + active.width / 2 - strip.left - strip.width / 2;
  }, []);

  const move = (direction: 1 | -1) => {
    const element = list.current!;
    element.scrollBy({
      left: direction * element.clientWidth * 0.75,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  };

  return (
    <div className={`relative ${className}`}>
      <ul
        ref={list}
        aria-label={label}
        className={`flex overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${listClassName}`}
        style={{
          maskImage: `linear-gradient(90deg, ${hidden.left ? "transparent" : "#000"}, #000 ${width}, #000 calc(100% - ${width}), ${hidden.right ? "transparent" : "#000"})`,
        }}
      >
        {children}
      </ul>
      {hidden.left ? (
        <ArrowButton side="left" label={copy.back} onClick={() => move(-1)} className="absolute left-2 top-(--arrow-y,50%) -translate-y-1/2 animate-[v-apare_200ms_ease-out]" />
      ) : null}
      {hidden.right ? (
        <ArrowButton side="right" label={copy.forward} onClick={() => move(1)} className="absolute right-2 top-(--arrow-y,50%) -translate-y-1/2 animate-[v-apare_200ms_ease-out]" />
      ) : null}
    </div>
  );
}
