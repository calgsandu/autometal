"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { catalogCopy, catalogHref, type CatalogLocale } from "@/lib/vitrina/i18n";
import { ArrowButton, Strip } from "./strip";
import type { Box, Vehicle, VehiclePart } from "./vehicles";

gsap.registerPlugin(useGSAP);

export type GaragePart = VehiclePart & { id: string; title: string };
export type GarageVehicle = Omit<Vehicle, "parts"> & { parts: GaragePart[] };

const layer = (name: string) => `/vitrina/masini/${name}.webp`;

/** „Prag ușă față stânga, lung” → numele scurt și restul denumirii. */
function title(part: GaragePart) {
  const [name, ...detail] = part.title.split(", ");
  return { name: name.replace(/ (stânga|левая сторона)$/, ""), detail: detail.join(", ") };
}

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * „Unde a ruginit?”: mașina intră în cadru, clientul apasă pe tabla ruginită,
 * bucata veche cade și panoul real din catalog se așază în locul ei. Când toate
 * sunt schimbate, tabla nouă se vopsește și mașina rămâne curată.
 */
export function Garage({ locale, vehicles }: { locale: CatalogLocale; vehicles: GarageVehicle[] }) {
  const copy = catalogCopy(locale).garage;
  const root = useRef<HTMLDivElement>(null);
  const car = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [fixed, setFixed] = useState<string[]>([]);
  const [active, setActive] = useState<string | null>(null);

  const vehicle = vehicles[index];
  const part = vehicle.parts.find((entry) => entry.code === active) ?? null;
  const done = vehicle.parts.every((entry) => fixed.includes(entry.code));

  const place = ([x, y, width, height]: Box) => ({
    left: `${x / 10}%`,
    top: `${(y / vehicle.height) * 100}%`,
    width: `${width / 10}%`,
    height: `${(height / vehicle.height) * 100}%`,
  });

  const { contextSafe } = useGSAP(
    () => {
      if (reducedMotion()) return;
      const area = (entry: GaragePart) => entry.box[2] * entry.box[3];
      const demo = vehicle.parts.reduce((big, entry) => (area(entry) > area(big) ? entry : big));
      const distance = (root.current!.clientWidth + car.current!.clientWidth) / 2 + 40;
      // Cauciucul e de vreo 1,6 ori mai mare decât janta.
      const tyre = (vehicle.rims[0].r * 1.6 * car.current!.clientWidth) / 1000;
      gsap
        .timeline()
        .fromTo(car.current, { x: distance }, { x: 0, duration: 1.9, ease: "power3.out" })
        .fromTo("[data-rim]", { rotation: (distance / tyre) * (180 / Math.PI) }, { rotation: 0, duration: 1.9, ease: "power3.out" }, 0)
        // Prima piesă se schimbă singură, ca demonstrație.
        .call(() => replace(demo.code, false), undefined, 1.9)
        // Apoi conturul celorlalte piese se aprinde pe rând: și ele se pot apăsa.
        .to(
          `[data-outline]:not([data-outline="${demo.code}"])`,
          { keyframes: [{ opacity: 0.9, duration: 0.2 }, { opacity: 0, duration: 0.55 }], stagger: 0.13, clearProps: "opacity" },
          3.5,
        )
        .call(() => vehicles.forEach((entry) => (new window.Image().src = layer(entry.id))));
    },
    { scope: root, dependencies: [index], revertOnUpdate: true },
  );

  // Toate piesele sunt puse: vopseaua trece peste tabla gri, din față spre spate.
  useGSAP(
    () => {
      if (!done) return;
      if (reducedMotion()) return void gsap.set("[data-metal]", { autoAlpha: 0 });
      gsap.fromTo(
        "[data-metal]",
        { maskImage: "linear-gradient(90deg, transparent 46%, #000 54%)", maskSize: "230% 100%", maskPosition: "100% 0%" },
        { maskPosition: "0% 0%", duration: 2.4, delay: 1.5, ease: "power1.inOut" },
      );
    },
    { scope: root, dependencies: [done], revertOnUpdate: true },
  );

  const swap = contextSafe((entry: GaragePart) => {
    if (reducedMotion()) return;
    const find = (name: string) => car.current!.querySelector<HTMLElement>(`[data-${name}="${entry.code}"]`);
    const unit = car.current!.clientWidth / 1000;
    const [, y, , height] = entry.box;
    const floor = (vehicle.height - y - height) * unit;
    gsap
      .timeline()
      .set(find("old"), { opacity: 1 })
      .set(find("hole"), { opacity: 1 })
      // Tabla veche se desprinde, cade și rămâne o clipă jos.
      .to(find("old"), { y: 5 * unit, rotation: 0.6, duration: 0.18, ease: "power1.out" })
      .to(find("old"), { y: floor, rotation: 2.2, duration: 0.38, ease: "power2.in" })
      .to(find("old"), { opacity: 0, duration: 0.35 }, ">0.12")
      // Panoul nou vine dinspre privitor și se așază pe caroserie.
      .fromTo(
        find("fresh"),
        { scale: 1.09, y: -14 * unit, opacity: 0 },
        { scale: 1, y: 0, opacity: 1, duration: 0.75, ease: "power3.out" },
        0.5,
      )
      .set(find("hole"), { opacity: 0 })
      .fromTo(find("sheen"), { backgroundPositionX: "130%" }, { backgroundPositionX: "-30%", duration: 0.9, ease: "power1.inOut" }, 1.05);
  });

  function replace(code: string, follow = true) {
    setActive(code);
    const entry = vehicle.parts.find((item) => item.code === code)!;
    if (follow) {
      const thumb = root.current!.querySelector<HTMLElement>(`[data-thumb="${code}"]`)!;
      const list = thumb.closest("ul")!;
      list.scrollTo({ left: thumb.offsetLeft - (list.clientWidth - thumb.clientWidth) / 2, behavior: reducedMotion() ? "auto" : "smooth" });
    }
    if (fixed.includes(code)) return;
    setFixed((codes) => (codes.includes(code) ? codes : [...codes, code]));
    swap(entry);
  }

  /** Săgețile de pe telefon: piesa vecină, în ordinea miniaturilor de dedesubt. */
  function step(direction: 1 | -1) {
    const order = vehicle.parts;
    const from = order.findIndex((entry) => entry.code === active);
    replace(order.at((from + direction + (from < 0 && direction < 0 ? 1 : 0)) % order.length)!.code);
  }

  const show = contextSafe((next: number) => {
    if (next === index) return;
    const change = () => {
      setFixed([]);
      setActive(null);
      setIndex(next);
    };
    if (reducedMotion()) return change();
    const distance = (root.current!.clientWidth + car.current!.clientWidth) / 2 + 40;
    gsap
      .timeline({ onComplete: change })
      .to(car.current, { x: -distance, duration: 1.1, ease: "power2.in" })
      .to("[data-rim]", { rotation: -720, duration: 1.1, ease: "power2.in" }, 0);
  });

  return (
    <div ref={root} className="overflow-hidden">
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-end justify-between gap-x-10 gap-y-4 px-5 pt-20 sm:px-8 md:gap-y-5 md:pt-28">
        <h1 className="text-white">
          <span className="v-display block text-[clamp(2.5rem,8.6vw,7.25rem)] leading-[0.95]">{copy.title}</span>
          <span className="mt-2 block text-lg font-normal text-white/80 md:mt-3 md:text-xl">{copy.lead}</span>
        </h1>
        <div role="group" aria-label={copy.chooseCar} className="flex gap-6 pb-1 text-lg">
          {vehicles.map((entry, position) => (
            <button
              key={entry.id}
              type="button"
              aria-pressed={position === index}
              onClick={() => show(position)}
              className={`whitespace-nowrap py-1.5 font-medium decoration-2 underline-offset-8 transition-colors ${
                position === index ? "text-white underline" : "text-white/65 hover:text-white"
              }`}
            >
              {entry.name}
            </button>
          ))}
        </div>
      </div>

      <div className="v-stage mt-5 flex items-end md:mt-0">
        <div
          ref={car}
          key={vehicle.id}
          className="v-car relative mx-auto shrink-0 will-change-transform"
          style={{ aspectRatio: `1000 / ${vehicle.height}`, ["--w" as string]: vehicle.scale }}
        >
          <div aria-hidden className="v-shadow" />
          <Image src={layer(vehicle.id)} alt="" fill unoptimized priority={index === 0} />
          {vehicle.rims.map((rim, position) => (
            <span key={rim.x} data-rim aria-hidden className="absolute" style={place([rim.x - rim.r, rim.y - rim.r, rim.r * 2, rim.r * 2])}>
              <Image src={layer(`${vehicle.id}-janta-${position + 1}`)} alt="" fill unoptimized />
            </span>
          ))}

          {/* Zonele deja reparate, fără rugină. */}
          {vehicle.parts.map((entry) => (
            <span
              key={entry.code}
              aria-hidden
              className="absolute transition-opacity delay-200 duration-500"
              style={{ ...place(entry.clean), opacity: fixed.includes(entry.code) ? 1 : 0 }}
            >
              <Image src={layer(`${vehicle.id}-${entry.slug}-curat`)} alt="" fill unoptimized />
            </span>
          ))}
          {vehicle.parts.map((entry) => (
            <span key={entry.code} data-hole={entry.code} aria-hidden className="absolute opacity-0" style={place(entry.box)}>
              <Image src={layer(`${vehicle.id}-${entry.slug}-nou`)} alt="" fill unoptimized className="brightness-[0.12]" />
            </span>
          ))}
          <div data-metal aria-hidden className="absolute inset-0">
            {vehicle.parts.map((entry) => {
              const source = layer(`${vehicle.id}-${entry.slug}-nou`);
              return (
                <span
                  key={entry.code}
                  data-fresh={entry.code}
                  className="v-metal absolute"
                  style={{ ...place(entry.box), visibility: fixed.includes(entry.code) ? "visible" : "hidden" }}
                >
                  <Image src={source} alt="" fill unoptimized />
                  <span data-sheen={entry.code} className="v-sheen" style={{ maskImage: `url("${source}")` }} />
                </span>
              );
            })}
          </div>
          {vehicle.parts.map((entry) => (
            <span key={entry.code} data-old={entry.code} aria-hidden className="absolute opacity-0" style={place(entry.box)}>
              <Image src={layer(`${vehicle.id}-${entry.slug}-vechi`)} alt="" fill unoptimized />
            </span>
          ))}

          {vehicle.parts.map((entry) => {
            const points = entry.outline.split(" ").map((point) => point.split(",").map(Number));
            return (
              <div key={entry.code} className="group contents">
                <button
                  type="button"
                  aria-label={fixed.includes(entry.code) ? entry.title : copy.replace(entry.title)}
                  onClick={() => replace(entry.code)}
                  className="absolute inset-0 cursor-pointer"
                  style={{
                    clipPath: `polygon(${points.map(([x, y]) => `${x / 10}% ${((y / vehicle.height) * 100).toFixed(2)}%`).join(",")})`,
                  }}
                />
                <svg
                  data-outline={entry.code}
                  aria-hidden
                  viewBox={`0 0 1000 ${vehicle.height}`}
                  className="pointer-events-none absolute inset-0 size-full overflow-visible opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-has-focus-visible:opacity-100"
                >
                  <polygon points={entry.outline} fill="none" stroke="#fff" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                </svg>
              </div>
            );
          })}
        </div>
      </div>

      <div className="relative bg-(--c-deep) text-white">
        <div className="mx-auto grid w-full max-w-7xl gap-x-10 gap-y-4 px-5 py-5 sm:px-8 md:gap-y-5 md:py-6 lg:min-h-44 lg:grid-cols-[24rem_1fr] lg:items-center">
          <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-5 gap-y-4 max-md:justify-center lg:block">
            {/* Pe telefon tabla e îngustă pentru deget: piesa se schimbă și din săgeți. */}
            <ArrowButton side="left" label={copy.previousPart} onClick={() => step(-1)} className="shrink-0 md:hidden" />
            <p aria-live="polite" className="min-w-0 max-md:flex-1 max-md:text-center">
              <span className="v-display block text-[1.6rem] leading-none md:text-[2.1rem]">
                {done ? copy.done : part ? title(part).name : copy.hint}
              </span>
              {part && (done || title(part).detail) ? (
                <span className="mt-2 block truncate text-white/75">{done ? title(part).name : title(part).detail}</span>
              ) : null}
            </p>
            <ArrowButton side="right" label={copy.nextPart} onClick={() => step(1)} className="shrink-0 md:hidden" />
            {part ? (
              <div className="flex shrink-0 gap-2 max-md:w-full max-md:justify-center lg:mt-5">
                <Link
                  href={catalogHref(locale, `/piesa/${part.id}`)}
                  className="rounded-lg bg-white px-5 py-3 font-semibold text-(--c-deep) transition-colors hover:bg-[#dbe3f5]"
                >
                  {copy.seePart}
                </Link>
                {done ? (
                  <button
                    type="button"
                    onClick={() => show((index + 1) % vehicles.length)}
                    className="rounded-lg px-5 py-3 font-semibold shadow-[inset_0_0_0_1.5px_rgb(255_255_255/0.5)] transition-colors hover:bg-white/10"
                  >
                    {copy.next}
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
          <Strip
            locale={locale}
            className="-mx-5 min-w-0 [--arrow-y:2.2rem] sm:-mx-8 lg:mx-0 max-md:[&>button]:hidden"
            listClassName="gap-1 px-5 sm:px-8 lg:justify-end lg:px-0"
          >
            {vehicle.parts.map((entry) => (
              <li key={entry.code} data-thumb={entry.code} className="shrink-0">
                <button
                  type="button"
                  onClick={() => replace(entry.code)}
                  aria-pressed={active === entry.code}
                  className={`flex h-full w-24 flex-col items-center gap-2.5 rounded-lg px-2 pb-3 pt-3 md:w-28 text-sm leading-tight transition-colors ${
                    active === entry.code ? "bg-white/15" : "text-white/80 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <span className="relative block h-11 w-full">
                    <Image src={`/vitrina/piese/${entry.slug}.webp`} alt="" fill unoptimized loading="eager" className="object-contain" />
                  </span>
                  {title(entry).name}
                </button>
              </li>
            ))}
          </Strip>
        </div>
      </div>
    </div>
  );
}
