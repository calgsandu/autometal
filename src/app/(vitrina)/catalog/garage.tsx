"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { catalogCopy, catalogHref, type CatalogLocale } from "@/lib/vitrina/i18n";
import { ArrowButton } from "./strip";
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

const area = (part: GaragePart) => part.box[2] * part.box[3];

/** Mijlocul muchiei de sus: acolo se prinde eticheta piesei. */
function anchor(part: GaragePart) {
  const points = part.outline.split(" ").map((point) => point.split(",").map(Number));
  const top = Math.min(...points.map(([, y]) => y));
  const edge = points.filter(([, y]) => y <= top + 4).map(([x]) => x);
  return { x: (Math.min(...edge) + Math.max(...edge)) / 2, y: top };
}

/** Când s-a terminat demonstrația și mouse-ul poate lua locul prezentării. */
const DEMO_END = 5.4;

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Eticheta de pe mașină, cu o linie până la piesă. Nu iese niciodată din lățimea mașinii. */
function Tag({ part, height, text }: { part: GaragePart; height: number; text: string }) {
  const { x, y } = anchor(part);
  const at = { left: `${x / 10}%`, top: `${(y / height) * 100}%` };
  return (
    <div aria-hidden className="v-tag pointer-events-none absolute inset-0">
      <span className="absolute -mt-4 h-5 w-0.5 -translate-x-1/2 bg-(--c-accent)" style={at} />
      <span
        className="absolute whitespace-nowrap rounded-lg bg-(--c-accent) px-2.5 py-1 font-semibold text-white shadow-[0_3px_14px_rgb(5_12_32/0.4)] md:px-3.5 md:py-1.5 md:text-lg"
        style={{ ...at, transform: `translate(-${x / 10}%, calc(-100% - 1rem))` }}
      >
        {text}
      </span>
    </div>
  );
}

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
  // Numele de lângă săgeți se schimbă la apăsare, înainte să ajungă mașina în cadru.
  const [heading, setHeading] = useState(0);
  const [round, setRound] = useState(0);
  const goal = useRef(0);
  const side = useRef<1 | -1>(1);
  const leaving = useRef(false);
  const intro = useRef<gsap.core.Timeline>(null);
  const tour = useRef<gsap.core.Timeline>(null);
  const [fixed, setFixed] = useState<string[]>([]);
  // Piesele noi deja așezate pe caroserie, după animație.
  const [landed, setLanded] = useState<string[]>([]);
  const [active, setActive] = useState<string | null>(null);
  // Piesa pe care stă eticheta: arătată de prezentare, de mouse sau apăsată.
  const [spot, setSpot] = useState<string | null>(null);

  const vehicle = vehicles[index];
  const part = vehicle.parts.find((entry) => entry.code === active) ?? null;
  const done = vehicle.parts.every((entry) => fixed.includes(entry.code));
  const demo = vehicle.parts.reduce((big, entry) => (area(entry) > area(big) ? entry : big));
  const tagged = vehicle.parts.find((entry) => entry.code === spot) ?? null;

  const place = ([x, y, width, height]: Box) => ({
    left: `${x / 10}%`,
    top: `${(y / vehicle.height) * 100}%`,
    width: `${width / 10}%`,
    height: `${(height / vehicle.height) * 100}%`,
  });

  const { contextSafe } = useGSAP(
    () => {
      if (reducedMotion()) return;
      const distance = (root.current!.clientWidth + car.current!.clientWidth) / 2 + 40;
      // Cauciucul e de vreo 1,6 ori mai mare decât janta.
      const tyre = (vehicle.rims[0].r * 1.6 * car.current!.clientWidth) / 1000;
      const from = distance * side.current;
      intro.current = gsap
        .timeline()
        .fromTo(car.current, { x: from }, { x: 0, duration: 1.9, ease: "power3.out" })
        .fromTo("[data-rim]", { rotation: (from / tyre) * (180 / Math.PI) }, { rotation: 0, duration: 1.9, ease: "power3.out" }, 0)
        .fromTo("[data-outlines]", { opacity: 0 }, { opacity: 1, duration: 0.4 }, 1.7)
        .call(() => vehicles.forEach((entry) => (new window.Image().src = layer(entry.id))), undefined, 1.9);

      // Demonstrația: o atingere pe piesa cea mai mare o schimbă, apoi
      // celelalte își spun numele pe rând. Prima apăsare a clientului o oprește.
      tour.current = gsap
        .timeline()
        .call(() => setSpot(demo.code), undefined, 1.9)
        .fromTo("[data-tap]", { autoAlpha: 0, scale: 1.7 }, { autoAlpha: 1, scale: 1, duration: 0.5, ease: "power2.out" }, 2.2)
        .to("[data-tap]", { scale: 0.7, duration: 0.14, ease: "power2.in" }, 2.85)
        .call(() => fix(demo.code), undefined, 3)
        .to("[data-tap]", { scale: 2, autoAlpha: 0, duration: 0.45, ease: "power2.out" }, 3);
      const rest = vehicle.parts.filter((entry) => entry !== demo).sort((a, b) => anchor(a).x - anchor(b).x);
      rest.forEach((entry, position) => tour.current!.call(() => setSpot(entry.code), undefined, DEMO_END + position * 0.85));
      tour.current.call(() => setSpot(null), undefined, DEMO_END + rest.length * 0.85);
    },
    { scope: root, dependencies: [round], revertOnUpdate: true },
  );

  // Toate piesele sunt puse: vopseaua trece peste tabla gri, din față spre spate.
  useGSAP(
    () => {
      if (!done) return;
      if (reducedMotion()) return void gsap.set("[data-metal]", { autoAlpha: 0 });
      gsap
        .timeline()
        .call(() => setSpot(null), undefined, 2.4)
        .fromTo(
          "[data-metal]",
          { maskImage: "linear-gradient(90deg, transparent 46%, #000 54%)", maskSize: "230% 100%", maskPosition: "100% 0%" },
          { maskPosition: "0% 0%", duration: 2.4, ease: "power1.inOut" },
          2.4,
        );
    },
    { scope: root, dependencies: [done], revertOnUpdate: true },
  );

  const swap = contextSafe((entry: GaragePart) => {
    const settle = () => setLanded((codes) => [...codes, entry.code]);
    if (reducedMotion()) return settle();
    const find = (name: string) => car.current!.querySelector<HTMLElement>(`[data-${name}="${entry.code}"]`);
    if (gsap.isTweening([find("old"), find("fresh")])) return;
    setLanded((codes) => codes.filter((code) => code !== entry.code));
    const unit = car.current!.clientWidth / 1000;
    const [, y, , height] = entry.box;
    const floor = (vehicle.height - y - height) * unit;
    gsap
      .timeline()
      .set(find("old"), { opacity: 1, y: 0, rotation: 0 })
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
      .fromTo(find("sheen"), { backgroundPositionX: "130%" }, { backgroundPositionX: "-30%", duration: 0.9, ease: "power1.inOut" }, 1.05)
      .call(settle, undefined, 1.15);
  });

  function fix(code: string) {
    setFixed((codes) => (codes.includes(code) ? codes : [...codes, code]));
    swap(vehicle.parts.find((entry) => entry.code === code)!);
  }

  function replace(code: string) {
    tour.current?.kill();
    gsap.set("[data-tap]", { autoAlpha: 0 });
    setActive(code);
    setSpot(code);
    // Apăsată din nou, piesa se schimbă încă o dată, cât timp mașina nu e vopsită.
    if (!done) fix(code);
  }

  /** Mouse-ul sau tastatura arată o piesă, fără să taie demonstrația. */
  function point(code: string | null) {
    if (tour.current?.isActive()) {
      if (tour.current.time() < DEMO_END) return;
      tour.current.kill();
    }
    setSpot(code);
  }

  /** Săgețile: mașina iese din cadru, iar din partea săgeții intră vecina ei. */
  const drive = contextSafe((direction: 1 | -1) => {
    goal.current = (goal.current + direction + vehicles.length) % vehicles.length;
    side.current = direction;
    setHeading(goal.current);
    // Apăsată de mai multe ori la rând, săgeata mută doar ținta.
    if (leaving.current) return;
    const change = () => {
      leaving.current = false;
      setFixed([]);
      setLanded([]);
      setActive(null);
      setSpot(null);
      setIndex(goal.current);
      setRound((count) => count + 1);
    };
    if (reducedMotion()) return change();
    leaving.current = true;
    intro.current?.kill();
    tour.current?.kill();
    const distance = (root.current!.clientWidth + car.current!.clientWidth) / 2 + 40;
    gsap
      .timeline({ onComplete: change })
      .to(car.current, { x: -distance * direction, duration: 0.8, ease: "power2.in" })
      .to("[data-rim]", { rotation: -720 * direction, duration: 0.8, ease: "power2.in" }, 0);
  });

  return (
    <div ref={root} className="overflow-hidden">
      <h1 className="mx-auto w-full max-w-7xl px-5 pt-20 text-white sm:px-8 md:pt-28">
        <span className="v-display block text-[clamp(2.5rem,8.6vw,7.25rem)] leading-[0.95]">{copy.title}</span>
        <span className="mt-2 block text-lg font-normal text-white/80 md:mt-3 md:text-xl">{copy.lead}</span>
      </h1>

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
              <button
                key={entry.code}
                type="button"
                aria-label={fixed.includes(entry.code) ? entry.title : copy.replace(entry.title)}
                onClick={() => replace(entry.code)}
                onPointerEnter={(event) => event.pointerType === "mouse" && point(entry.code)}
                onPointerLeave={(event) => event.pointerType === "mouse" && point(active)}
                onFocus={() => point(entry.code)}
                onBlur={() => point(active)}
                className="absolute inset-0 cursor-pointer"
                style={{
                  clipPath: `polygon(${points.map(([x, y]) => `${x / 10}% ${((y / vehicle.height) * 100).toFixed(2)}%`).join(",")})`,
                }}
              />
            );
          })}

          <svg
            data-outlines
            aria-hidden
            viewBox={`0 0 1000 ${vehicle.height}`}
            className="pointer-events-none absolute inset-0 size-full overflow-visible"
          >
            {vehicle.parts.map((entry) => (
              <polygon
                key={entry.code}
                points={entry.outline}
                fill="none"
                vectorEffect="non-scaling-stroke"
                className="v-outline"
                data-state={landed.includes(entry.code) ? "nou" : spot === entry.code ? "ales" : fixed.includes(entry.code) ? "nou" : "ruginit"}
              />
            ))}
          </svg>
          <span
            data-tap
            aria-hidden
            className="pointer-events-none invisible absolute -ml-5 -mt-5 size-10 rounded-full border-2 border-white! bg-(--c-accent)/60 shadow-[0_2px_12px_rgb(5_12_32/0.5)]"
            style={{ left: `${(demo.box[0] + demo.box[2] / 2) / 10}%`, top: `${((demo.box[1] + demo.box[3] / 2) / vehicle.height) * 100}%` }}
          />
          {tagged ? <Tag key={`${tagged.code}-${landed.includes(tagged.code)}`} part={tagged} height={vehicle.height} text={landed.includes(tagged.code) ? copy.fresh : title(tagged).name} /> : null}
        </div>
      </div>

      {/* Trei zone despărțite: ce mașină, ce piesă, toate piesele ei. */}
      <div className="relative bg-(--c-deep) text-white">
        <div className="mx-auto grid w-full max-w-7xl gap-y-4 px-5 py-5 sm:px-8 md:grid-cols-[18rem_1fr] md:items-center md:py-6 lg:min-h-40 lg:grid-cols-[18rem_1fr_auto]">
          <div role="group" aria-label={copy.chooseCar} className="flex items-center justify-between gap-3 md:pr-6">
            {vehicles.length > 1 ? (
              <ArrowButton side="left" label={copy.previous} onClick={() => drive(-1)} className="shrink-0" />
            ) : null}
            <p aria-live="polite" className="v-display whitespace-nowrap text-[1.7rem] leading-none">
              {vehicles[heading].name}
            </p>
            {vehicles.length > 1 ? (
              <ArrowButton side="right" label={copy.next} onClick={() => drive(1)} className="shrink-0" />
            ) : null}
          </div>

          <div
            className="flex min-h-[6rem] md:min-h-[4.75rem] items-center justify-between gap-4 border-white/15! pt-4 max-md:border-t md:border-l md:px-6 md:pt-0"
          >
            <p aria-live="polite" className="min-w-0 leading-snug">
              <span className="block text-xl font-semibold leading-tight">
                {done ? copy.done : part ? title(part).name : copy.hint}
              </span>
              <span className={`mt-1 block text-white/75 ${part ? "max-md:truncate" : ""}`}>
                {part ? (done ? title(part).name : title(part).detail || copy.fresh) : copy.promise}
              </span>
            </p>
            {part ? (
              <Link
                href={catalogHref(locale, `/piesa/${part.id}`)}
                className="shrink-0 rounded-lg bg-white px-5 py-3 font-semibold text-(--c-deep) transition-colors hover:bg-[#dbe3f5]"
              >
                {copy.seePart}
              </Link>
            ) : null}
          </div>

          {/* Fără nume sub ele: numele apare alături, la piesa aleasă. */}
          <ul className="flex gap-1 border-white/15! max-lg:justify-center md:max-lg:col-span-2 lg:border-l lg:pl-6">
            {vehicle.parts.map((entry) => (
              <li key={entry.code} className="min-w-0 max-w-20 flex-1 lg:w-[4.4rem]">
                <button
                  type="button"
                  title={entry.title}
                  aria-label={entry.title}
                  aria-pressed={active === entry.code}
                  onClick={() => replace(entry.code)}
                  className={`relative block h-[max(3.5rem,46px)] w-full rounded-lg transition-[background-color,opacity] ${
                    active === entry.code ? "bg-white/20" : "opacity-75 hover:bg-white/10 hover:opacity-100"
                  }`}
                >
                  <Image src={`/vitrina/piese/${entry.slug}.webp`} alt="" fill unoptimized loading="eager" className="object-contain p-1.5" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
