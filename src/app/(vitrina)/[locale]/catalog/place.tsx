"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { STORE } from "@/lib/store";
import { catalogCopy, type CatalogLocale } from "@/lib/vitrina/i18n";
import { SHOPS } from "./place-data";
import { Photo } from "./photo";
import type { createPlace, Pin } from "./place-scene";
import { ArrowButton } from "./strip";

gsap.registerPlugin(ScrollTrigger);

const DIRECTIONS = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent("Calea Orheiului 112, Chișinău")}`;
/** Privim dinspre parcare: piața în față, Zikkurat în spate, strada în dreapta. */
const FROM = -0.42;

/** Ziua de azi la Chișinău („Mo”). Pe server lipsește: pagina e păstrată gata făcută și ar arăta altă zi. */
const useToday = () =>
  useSyncExternalStore(
    () => () => {},
    () => new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "Europe/Chisinau" }).format(new Date()).slice(0, 2),
    () => null,
  );

/** Macheta 3D a locului: se apropie de butic odată cu derularea și se rotește cu degetul sau cu mouse-ul. */
export function Place({ locale, heading: Heading = "h2" }: { locale: CatalogLocale; heading?: "h1" | "h2" }) {
  const { shop: copy, info } = catalogCopy(locale);
  const today = useToday();
  const stage = useRef<HTMLDivElement>(null);
  const turn = useRef<(by: number) => void>(() => {});
  /** Fără WebGL arătăm aceeași machetă ca imagine. */
  const [flat, setFlat] = useState(false);

  const pins: (Pin & { name: string })[] = [
    { id: "zikkurat", name: "Zikkurat", at: [-36, 62, 13] },
    { id: "parking", name: copy.parking, at: [-6, -62, 3] },
    { id: "stadium", name: copy.stadium, at: [246, 0, 4] },
    { id: "street", name: "Calea Orheiului", at: [72, 54, 2] },
    ...SHOPS.map(({ name, cells }) => ({
      id: `shop-${name}`,
      name: copy.booth(name),
      at: [0, 1, 2].map((axis) => (axis < 2 ? cells.reduce((sum, cell) => sum + cell[axis], 0) / cells.length : 4)) as Pin["at"],
    })),
  ];
  const points = useRef(pins);

  useEffect(() => {
    const element = stage.current!;
    const canvas = element.querySelector("canvas")!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const view = { angle: FROM, near: still ? 1 : 0 };
    let place: ReturnType<typeof createPlace> | undefined;
    let trigger: ScrollTrigger | undefined;
    let frame = 0;
    let gone = false;

    const draw = () => {
      frame = 0;
      if (!place) return;
      for (const pin of place.render(view)) {
        const label = element.querySelector<HTMLElement>(`[data-pin="${pin.id}"]`)!;
        const inside = pin.visible && pin.x > 40 && pin.x < element.clientWidth - 40 && pin.y > 30 && pin.y < element.clientHeight;
        label.style.transform = `translate(${pin.x.toFixed(1)}px, ${pin.y.toFixed(1)}px)`;
        // De departe, etichetele s-ar călca una pe alta: apar când camera s-a apropiat.
        label.style.opacity = inside && view.near > 0.7 ? "1" : "0";
      }
    };
    // Desenăm doar când se schimbă ceva, nu la fiecare cadru.
    const ask = () => {
      frame ||= requestAnimationFrame(draw);
    };
    turn.current = (by) => {
      gsap.to(view, { angle: view.angle + by, duration: still ? 0 : 0.9, ease: "power3.out", overwrite: "auto", onUpdate: ask });
    };

    let from: { x: number; angle: number } | null = null;
    const down = (event: PointerEvent) => {
      from = { x: event.clientX, angle: view.angle };
      canvas.setPointerCapture(event.pointerId);
    };
    const move = (event: PointerEvent) => {
      if (!from) return;
      gsap.killTweensOf(view, "angle");
      view.angle = from.angle - (event.clientX - from.x) * 0.005;
      ask();
    };
    const up = () => (from = null);
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);

    const size = new ResizeObserver(() => {
      place?.resize(element.clientWidth, element.clientHeight);
      ask();
    });

    const start = async () => {
      const { createPlace: create } = await import("./place-scene");
      if (gone) return;
      try {
        place = create(canvas, points.current);
      } catch {
        setFlat(true);
        return;
      }
      size.observe(element);
      element.dataset.ready = "";
      if (still) return;
      trigger = ScrollTrigger.create({
        trigger: element,
        start: "top 85%",
        end: "bottom 100%",
        scrub: 0.8,
        animation: gsap.fromTo(view, { near: 0 }, { near: 1, ease: "power2.inOut", onUpdate: ask }),
      });
    };
    const close = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        close.disconnect();
        void start();
      },
      { rootMargin: "900px" },
    );
    close.observe(element);

    return () => {
      gone = true;
      close.disconnect();
      size.disconnect();
      trigger?.animation?.kill();
      trigger?.kill();
      gsap.killTweensOf(view);
      cancelAnimationFrame(frame);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      place?.dispose();
    };
  }, []);

  return (
    <div className="grid lg:grid-cols-[minmax(0,5fr)_minmax(0,8fr)] lg:items-center">
      <div className="relative lg:order-last">
        <div
          ref={stage}
          role="img"
          aria-label={copy.mapLabel}
          className="v-schelet group relative h-[27rem] overflow-hidden bg-[#dfe5ec] md:h-[42rem] lg:h-[min(46rem,84svh)] lg:rounded-l-(--panel)"
        >
          {flat ? <Photo src="/vitrina/zona.webp" alt="" fill sizes="(min-width: 1024px) 62vw, 100vw" className="object-cover object-[72%_50%]" /> : null}
          <canvas className="absolute inset-0 size-full cursor-grab touch-pan-y opacity-0 transition-opacity duration-500 active:cursor-grabbing group-data-ready:opacity-100" />
          {pins.map((pin) => (
            <span key={pin.id} data-pin={pin.id} className="pointer-events-none absolute left-0 top-0 opacity-0 transition-opacity duration-300">
              {pin.id.startsWith("shop") ? (
                <span className="absolute bottom-0 left-0 flex -translate-x-1/2 flex-col items-center">
                  <span className="whitespace-nowrap rounded-lg bg-(--c-accent) px-2.5 py-1.5 text-base font-semibold tracking-[-0.02em] text-white shadow-[0_0_0_2px_#fff] md:px-4 md:py-2 md:text-2xl">
                    {pin.name}
                  </span>
                  <span className="h-9 w-[2px] bg-(--c-accent) md:h-16 md:w-[3px]" />
                </span>
              ) : (
                <span className="absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-lg bg-white/90 px-2 py-0.5 text-sm font-semibold md:px-2.5 md:py-1 md:text-base">
                  {pin.name}
                </span>
              )}
            </span>
          ))}
        </div>
        <div className={`absolute right-3 top-3 flex gap-2 md:right-6 md:top-6 ${flat ? "hidden" : ""}`}>
          <ArrowButton side="left" label={copy.turnLeft} onClick={() => turn.current(0.7)} />
          <ArrowButton side="right" label={copy.turnRight} onClick={() => turn.current(-0.7)} />
        </div>
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noopener"
          className="absolute bottom-0 right-0 bg-white/80 px-1.5 text-xs text-(--c-muted)"
        >
          © OpenStreetMap
        </a>
      </div>

      <div className="pt-7 max-lg:pr-(--side) pl-(--side) lg:py-10 lg:pr-12">
        <Heading className="v-display v-h2">{copy.title}</Heading>
        <p className="mt-4 text-lg leading-snug md:mt-7 md:text-2xl md:leading-snug">
          {copy.address}
          <br />
          {copy.city}
        </p>
        <p className="mt-3 max-w-[34ch] text-(--c-muted) md:mt-4 md:text-lg">{copy.place}</p>
        {STORE.hours.length > 0 ? (
          <dl className="mt-5 max-w-sm md:mt-7 md:text-lg">
            <dt className="sr-only">{info.hours}</dt>
            {STORE.hours.map((row) => (
              // Rândul de azi iese în față.
              <dd
                key={row.label.ro}
                className={`flex justify-between gap-6 ${row.days.some((day) => day === today) ? "font-semibold" : today ? "text-(--c-muted)" : ""}`}
              >
                <span>{row.label[locale]}</span>
                <span>
                  {row.opens}-{row.closes}
                </span>
              </dd>
            ))}
          </dl>
        ) : null}
        {STORE.email ? (
          <a href={`mailto:${STORE.email}`} className="v-link mt-4 inline-block font-semibold hover:text-(--c-accent) md:text-lg">
            {STORE.email}
          </a>
        ) : null}
        <div className="mt-6 flex flex-wrap gap-2.5 md:mt-9 md:gap-3">
          <a href={DIRECTIONS} target="_blank" rel="noopener" className="v-button v-press">
            {copy.directions}
          </a>
          {/* Pe prima pagină, telefonul e imediat dedesubt, la „Nu găsești piesa?”. */}
          {Heading === "h1" ? (
            <a href={STORE.phoneHref} className="v-button v-button-quiet v-press">
              {STORE.phone}
            </a>
          ) : null}
        </div>
      </div>
    </div>
  );
}
