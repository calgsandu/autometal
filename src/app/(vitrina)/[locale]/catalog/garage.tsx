"use client";

import { useEffect, useEffectEvent, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Image, { type ImageLoaderProps } from "next/image";
import Link from "next/link";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { catalogCopy, catalogHref, type CatalogLocale } from "@/lib/vitrina/i18n";
import { Photo } from "./photo";
import { ArrowButton } from "./strip";
import { turnOf, type Box, type Vehicle, type VehiclePart } from "./vehicles";

gsap.registerPlugin(useGSAP);

export type GaragePart = VehiclePart & { id: string; title: string; type: string };
export type GarageVehicle = Omit<Vehicle, "parts"> & { parts: GaragePart[] };

const layer = (name: string) => `/vitrina/masini/${name}.webp`;

/** Caroseria are și o variantă de 1200 px, de două ori mai ușoară: ajunge pe telefon și pe un ecran obișnuit. */
const bodyOf = (id: string) =>
  ({
    src: layer(id),
    loader: ({ src, width }: ImageLoaderProps) => (width > 1200 ? src : src.replace(".webp", "-mic.webp")),
    sizes: "(min-width: 768px) 74vw, 97vw",
    fill: true,
    loading: "eager",
    decoding: "sync",
  }) as const;

const rimOf = (id: string, position: number) =>
  ({ src: layer(`${id}-janta-${position + 1}`), fill: true, unoptimized: true, loading: "eager", decoding: "sync" }) as const;

/** „Prag ușă față stânga, lung” → „Prag ușă față”. */
const shortName = (part: GaragePart) => part.title.split(", ")[0].replace(/ (stânga|левая сторона)$/, "");

const outline = (part: GaragePart) => part.outline.split(" ").map((point) => point.split(",").map(Number));

/** Suprafața de tablă, nu a cadrului: la o arcă, mijlocul cadrului e roata. */
const area = (part: GaragePart) =>
  Math.abs(outline(part).reduce((sum, [x, y], index, points) => {
    const [nextX, nextY] = points[(index + 1) % points.length];
    return sum + x * nextY - nextX * y;
  }, 0)) / 2;

/** Mijlocul muchiei de sus: acolo se prinde eticheta piesei. */
function anchor(part: GaragePart) {
  const points = outline(part);
  const top = Math.min(...points.map(([, y]) => y));
  const edge = points.filter(([, y]) => y <= top + 4).map(([x]) => x);
  return { x: (Math.min(...edge) + Math.max(...edge)) / 2, y: top };
}

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Eticheta de pe mașină, cu o linie până la piesă. Nu iese niciodată din lățimea mașinii. */
function Tag({ part, height, text, detail }: { part: GaragePart; height: number; text: string; detail?: string }) {
  const { x, y } = anchor(part);
  const at = { left: `${x / 10}%`, top: `${(y / height) * 100}%` };
  return (
    <div aria-hidden className="v-tag pointer-events-none absolute inset-0">
      <span className="absolute -mt-4 h-5 w-0.5 -translate-x-1/2 bg-(--c-accent)" style={at} />
      <span
        className="absolute whitespace-nowrap rounded-lg bg-(--c-accent) px-3 py-1 font-semibold leading-snug text-white shadow-[0_0_0_2px_#fff,0_6px_18px_rgb(5_12_32/0.35)] md:px-4 md:py-1.5 md:text-lg"
        style={{ ...at, transform: `translate(-${x / 10}%, calc(-100% - 1rem))` }}
      >
        {text}
        {detail ? <span className="block text-sm font-normal text-white/85 md:text-base">{detail}</span> : null}
      </span>
    </div>
  );
}

/**
 * „Ți-a ruginit mașina?”: mașina clientului intră în cadru, iar o mână arată unde se
 * apasă. Nimic nu se schimbă singur: la apăsare, tabla veche cade, iar panoul real din
 * catalog pleacă de pe podea și se așază în locul ei. Când toate sunt schimbate, tabla
 * nouă se vopsește. Intrarea e în CSS (`.v-car`): nu așteaptă să pornească React.
 */
export function Garage({
  locale,
  vehicles,
  heading: ownHeading,
  onCar,
  onPart,
}: {
  locale: CatalogLocale;
  vehicles: GarageVehicle[];
  /** Pe pagina unui model, titlul e numele mașinii, nu întrebarea de pe prima pagină. */
  heading?: ReactNode;
  /** Săgețile au adus altă mașină. */
  onCar?: (vehicle: GarageVehicle) => void;
  onPart?: (vehicle: GarageVehicle, part: GaragePart) => void;
}) {
  const copy = catalogCopy(locale).garage;
  const root = useRef<HTMLDivElement>(null);
  const car = useRef<HTMLDivElement>(null);
  /** Mașina din cadru, partea din care intră și a câta e: fiecare schimbare o aduce din nou. */
  const [{ index, side, round }, setScene] = useState({ index: 0, side: 1, round: 0 });
  // Numele de lângă săgeți se schimbă la apăsare, înainte să ajungă mașina în cadru.
  const [heading, setHeading] = useState(0);
  const goal = useRef(0);
  const leaving = useRef(false);
  /** Mașina are toate pozele: abia acum vin straturile jocului, apoi celelalte mașini. */
  const [ready, setReady] = useState(false);
  /** Piesa apăsată înainte de ele: se schimbă de cum au venit. */
  const early = useRef<string | null>(null);
  const [fixed, setFixed] = useState<string[]>([]);
  // Piesele noi deja așezate pe caroserie, după animație.
  const [landed, setLanded] = useState<string[]>([]);
  const [active, setActive] = useState<string | null>(null);
  // Piesa pe care stă eticheta: cea de sub mouse sau cea apăsată.
  const [spot, setSpot] = useState<string | null>(null);

  const vehicle = vehicles[index];
  const part = vehicle.parts.find((entry) => entry.code === active) ?? null;
  const done = vehicle.parts.every((entry) => fixed.includes(entry.code));
  // Până la prima apăsare, mâna stă pe piesa cu cea mai multă tablă.
  const first = vehicle.parts.reduce((big, entry) => (area(entry) > area(big) ? entry : big));
  const invited = fixed.length === 0;
  const tagged = vehicle.parts.find((entry) => entry.code === spot) ?? null;
  const several = vehicles.length > 1;

  const place = ([x, y, width, height]: Box) => ({
    left: `${x / 10}%`,
    top: `${(y / vehicle.height) * 100}%`,
    width: `${width / 10}%`,
    height: `${(height / vehicle.height) * 100}%`,
  });

  useEffect(() => {
    let gone = false;
    const photos = [...car.current!.querySelectorAll<HTMLImageElement>(".v-photo")];
    void Promise.all(photos.map((photo) => photo.decode().catch(() => {}))).then(() => {
      if (!gone) setReady(true);
    });
    return () => {
      gone = true;
    };
  }, [round]);

  const { contextSafe } = useGSAP({ scope: root, dependencies: [round], revertOnUpdate: true });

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

  const swap = (entry: GaragePart) => contextSafe(() => {
    const settle = () => setLanded((codes) => [...codes, entry.code]);
    if (reducedMotion()) return settle();
    const find = (name: string) => car.current!.querySelector<HTMLElement>(`[data-${name}="${entry.code}"]`);
    if (gsap.isTweening([find("old"), find("fresh")])) return;
    setLanded((codes) => codes.filter((code) => code !== entry.code));
    const unit = car.current!.clientWidth / 1000;
    const [, y, , height] = entry.box;
    const floor = (vehicle.height - y - height) * unit;
    // Piesa nouă pleacă din locul ei de pe podea, de sub mașină.
    gsap.set(find("fresh"), { x: 0, y: 0, scale: 1, rotation: 0 });
    const from = root.current!.querySelector(`[data-spare="${entry.code}"]`)!.getBoundingClientRect();
    const to = find("fresh")!.getBoundingClientRect();
    gsap
      .timeline()
      .set(find("old"), { opacity: 1, y: 0, rotation: 0 })
      .set(find("hole"), { opacity: 1 })
      // Tabla veche se desprinde, cade și rămâne o clipă jos.
      .to(find("old"), { y: 5 * unit, rotation: 0.6, duration: 0.18, ease: "power1.out" })
      .to(find("old"), { y: floor, rotation: 2.2, duration: 0.38, ease: "power2.in" })
      .to(find("old"), { opacity: 0, duration: 0.35 }, ">0.12")
      .fromTo(
        find("fresh"),
        {
          x: from.left + from.width / 2 - to.left - to.width / 2,
          y: from.top + from.height / 2 - to.top - to.height / 2,
          scale: Math.min(1, from.width / to.width, from.height / to.height),
          rotation: -5,
        },
        { x: 0, y: 0, scale: 1, rotation: 0, duration: 0.95, ease: "power3.inOut" },
        0.12,
      )
      .set(find("hole"), { opacity: 0 }, 1.05)
      .fromTo(find("sheen"), { backgroundPositionX: "130%" }, { backgroundPositionX: "-30%", duration: 0.9, ease: "power1.inOut" }, 1.05)
      .call(settle, undefined, 1.1);
  })();

  async function fix(code: string) {
    // Pe o linie slabă, apăsarea poate veni înaintea pozelor piesei: tabla nu cade până nu are ce veni în loc.
    const from = car.current!;
    const sheets = from.querySelectorAll<HTMLImageElement>(`[data-old="${code}"] img, [data-fresh="${code}"] img`);
    await Promise.all([...sheets].map((sheet) => sheet.decode().catch(() => {})));
    if (car.current !== from || leaving.current) return;
    setFixed((codes) => (codes.includes(code) ? codes : [...codes, code]));
    swap(vehicle.parts.find((entry) => entry.code === code)!);
  }

  const pick = (code: string | null) => {
    setActive(code);
    setSpot(code);
  };

  function replace(code: string) {
    pick(code);
    onPart?.(vehicle, vehicle.parts.find((entry) => entry.code === code)!);
    // Apăsată din nou, piesa se schimbă încă o dată, cât timp mașina nu e vopsită.
    if (!ready) early.current = code;
    else if (!done) void fix(code);
  }

  const fixEarly = useEffectEvent(() => {
    if (early.current) void fix(early.current);
    early.current = null;
  });
  useEffect(() => {
    if (ready) fixEarly();
  }, [ready]);

  /** Săgețile: mașina iese din cadru, iar din partea săgeții intră vecina ei. */
  const drive = (direction: 1 | -1) => contextSafe(() => {
    goal.current = (goal.current + direction + vehicles.length) % vehicles.length;
    setHeading(goal.current);
    pick(null);
    early.current = null;
    onCar?.(vehicles[goal.current]);
    // Apăsată de mai multe ori la rând, săgeata mută doar ținta.
    if (leaving.current) return;
    const change = () => {
      leaving.current = false;
      setFixed([]);
      setLanded([]);
      pick(null);
      setReady(false);
      setScene((old) => ({ index: goal.current, side: direction, round: old.round + 1 }));
    };
    if (!ready || reducedMotion()) return change();
    leaving.current = true;
    const distance = (root.current!.clientWidth + car.current!.clientWidth) / 2 + 40;
    // Dacă încă intra în cadru, pleacă de unde a ajuns.
    gsap.set(car.current, { x: gsap.getProperty(car.current, "x"), animation: "none" });
    gsap.set("[data-rim]", { animation: "none" });
    gsap
      .timeline({ onComplete: change })
      .to(car.current, { x: -distance * direction, duration: 0.8, ease: "power2.in" })
      .to("[data-rim]", { rotation: -720 * direction, duration: 0.8, ease: "power2.in" }, 0);
  })();

  return (
    <div
      ref={root}
      className="grid grid-cols-1 overflow-x-clip [grid-template-areas:'titlu'_'scena'_'masina'_'piese'_'info'] xl:grid-cols-[minmax(0,1fr)_minmax(0,50rem)_minmax(0,1fr)] xl:[grid-template-areas:'titlu_titlu_titlu'_'scena_scena_scena'_'info_piese_.']"
    >
      <div className="v-side pb-3 pt-4 [grid-area:titlu] md:pt-7">
        {ownHeading ?? (
          <h1>
            <span className="v-display v-h1 block max-sm:max-w-[7em] lg:text-nowrap!">{copy.title}</span>
            <span className="mt-2.5 block text-lg font-normal leading-snug tracking-normal text-(--c-muted) md:mt-4 md:text-xl md:leading-snug lg:mt-5">
              {copy.lead}
            </span>
          </h1>
        )}
      </div>

      <div className="v-wall v-wall-fresh v-stage flex items-end [grid-area:scena] xl:-mt-7">
        <div
          ref={car}
          key={round}
          className="v-car relative z-10 mx-auto shrink-0 will-change-transform"
          style={{ aspectRatio: `1000 / ${vehicle.height}`, "--w": vehicle.scale, "--sens": side, "--tura": turnOf(vehicle) } as CSSProperties}
        >
          <div aria-hidden className="v-shadow" />
          <Photo {...bodyOf(vehicle.id)} alt="" preload={round === 0} fetchPriority="high" />
          {vehicle.rims.map((rim, position) => (
            <span key={rim.x} data-rim aria-hidden className="v-rim absolute" style={place([rim.x - rim.r, rim.y - rim.r, rim.r * 2, rim.r * 2])}>
              <Photo {...rimOf(vehicle.id, position)} alt="" fetchPriority="high" />
            </span>
          ))}

          {ready ? (
            <>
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
            </>
          ) : null}

          {vehicle.parts.map((entry) => {
            const points = outline(entry);
            return (
              <button
                key={entry.code}
                type="button"
                aria-label={fixed.includes(entry.code) ? entry.title : copy.replace(entry.title)}
                onClick={() => replace(entry.code)}
                onPointerEnter={(event) => event.pointerType === "mouse" && setSpot(entry.code)}
                onPointerLeave={(event) => event.pointerType === "mouse" && setSpot(active)}
                onFocus={() => setSpot(entry.code)}
                onBlur={() => setSpot(active)}
                className="absolute inset-0 cursor-pointer"
                style={{
                  clipPath: `polygon(${points.map(([x, y]) => `${x / 10}% ${((y / vehicle.height) * 100).toFixed(2)}%`).join(",")})`,
                }}
              />
            );
          })}

          <svg
            data-guide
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
                data-state={landed.includes(entry.code) ? "nou" : spot === entry.code || (invited && !spot && entry === first) ? "ales" : fixed.includes(entry.code) ? "nou" : "ruginit"}
              />
            ))}
          </svg>
          {tagged ? (
            <Tag
              key={`${tagged.code}-${landed.includes(tagged.code)}`}
              part={tagged}
              height={vehicle.height}
              text={landed.includes(tagged.code) ? copy.fresh : copy.replace(shortName(tagged))}
              detail={landed.includes(tagged.code) ? copy.material : undefined}
            />
          ) : null}
          {/* Sub eticheta altei piese doar se ascunde: scoasă din pagină, ar apărea iar cu întârzierea de la intrare. */}
          {invited ? (
            <div data-guide aria-hidden className={`pointer-events-none absolute inset-0 ${tagged ? "invisible" : ""}`}>
              <Tag part={first} height={vehicle.height} text={copy.tap} />
              <span
                className="absolute"
                style={{ left: `${(first.box[0] + first.box[2] / 2) / 10}%`, top: `${((first.box[1] + first.box[3] / 2) / vehicle.height) * 100}%` }}
              >
                <span className="v-ripple absolute -ml-6 -mt-6 size-12 rounded-full border-[3px] border-(--c-accent)! bg-(--c-accent)/25" />
                {/* Vârful degetului stă exact pe piesă. */}
                <svg viewBox="0 0 24 24" className="v-hand absolute -ml-[1.4rem] -mt-[0.75rem] size-12 origin-[48%_25%] md:-ml-[1.9rem] md:-mt-[1rem] md:size-16">
                  <path
                    d="M18.84 15.87l-4.54-2.26c-.17-.07-.35-.11-.54-.11H13v-6c0-.83-.67-1.5-1.5-1.5S10 6.67 10 7.5v10.74l-3.43-.72c-.08-.01-.15-.03-.24-.03-.31 0-.59.13-.79.33l-.79.8 4.94 4.94c.27.27.65.44 1.06.44h6.79c.75 0 1.33-.55 1.44-1.28l.75-5.27c.01-.07.02-.14.02-.2 0-.62-.38-1.16-.91-1.38z"
                    fill="#fff"
                    stroke="var(--c-deep)"
                    strokeWidth="1.1"
                    strokeLinejoin="round"
                    paintOrder="stroke"
                  />
                </svg>
              </span>
            </div>
          ) : null}
        </div>
        {/* Celelalte mașini, ca săgeata să le aducă imediat. */}
        {ready
          ? vehicles
              .filter((other) => other !== vehicle)
              .map((other) => (
                <span key={other.id} aria-hidden className="invisible absolute inset-0">
                  <Image {...bodyOf(other.id)} alt="" loading="lazy" fetchPriority="low" />
                  {other.rims.map((rim, position) => (
                    <Image key={rim.x} {...rimOf(other.id, position)} alt="" loading="lazy" fetchPriority="low" />
                  ))}
                </span>
              ))
          : null}
      </div>

      {/* Pe telefon stau sub mașină; pe ecranul lat, pe perete. */}
      {several ? (
        <div
          role="group"
          aria-label={copy.chooseCar}
          className="v-side z-20 flex items-center justify-between [grid-area:masina] lg:pointer-events-none lg:translate-y-6 lg:self-center lg:[grid-area:scena] xl:-translate-y-4"
        >
          <ArrowButton side="left" label={copy.previous} onClick={() => drive(-1)} className="lg:pointer-events-auto lg:size-14" />
          <ArrowButton side="right" label={copy.next} onClick={() => drive(1)} className="lg:pointer-events-auto lg:size-14" />
        </div>
      ) : null}

      {/* Piesele stau pe podea, în fața mașinii. Fără nume sub ele: numele apare la piesa
          aleasă, iar pe ecranul lat stă tot pe podea, în stânga lor. */}
      <ul className="v-side relative z-10 flex justify-center gap-1 pt-2 [grid-area:piese] sm:gap-4 xl:-mt-(--bench) xl:px-0 xl:pt-0">
        {vehicle.parts.map((entry) => (
          <li key={entry.code} className="min-w-0 max-w-28 flex-1 xl:max-w-32">
            <button
              type="button"
              title={entry.title}
              aria-label={entry.title}
              aria-pressed={active === entry.code}
              data-spare={entry.code}
              data-taken={fixed.includes(entry.code) ? "" : undefined}
              onClick={() => replace(entry.code)}
              className="v-spare v-schelet v-schelet-tabla"
            >
              <Photo src={`/vitrina/piese/${entry.slug}.webp`} alt="" fill sizes="(min-width: 1280px) 8rem, 14vw" className="object-contain px-1 pb-2 pt-0.5" />
            </button>
          </li>
        ))}
      </ul>

      {/* Piesa aleasă și fișa ei. Pe telefon stă între săgeți, în locul numelui mașinii. */}
      <div
        className={`relative z-10 leading-snug xl:-mt-(--bench) xl:self-center xl:pr-6 ${
          several
            ? "max-lg:z-20 max-lg:mx-[calc(var(--side)+3.25rem)] max-lg:self-center max-lg:text-center max-lg:[grid-area:masina] lg:pl-(--side) lg:[grid-area:info] lg:max-xl:min-h-14 lg:max-xl:pt-2"
            : "min-h-14 pl-(--side) pt-2 [grid-area:info] xl:min-h-0 xl:pt-0"
        }`}
      >
        <p aria-live="polite" className="font-semibold xl:text-xl xl:leading-tight">
          <span className={part ? "" : "lg:sr-only"}>
            {part ? (done ? copy.done : shortName(part)) : several ? vehicles[heading].name : null}
          </span>{" "}
          <span className="sr-only">{copy.progress(fixed.length, vehicle.parts.length)}</span>
        </p>
        {part ? (
          <Link href={catalogHref(locale, `/piesa/${part.id}`)} className="v-link font-semibold text-(--c-accent) xl:mt-1 xl:inline-block xl:text-xl">
            {done ? shortName(part) : copy.seePart}
          </Link>
        ) : null}
      </div>
    </div>
  );
}
