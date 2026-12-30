"use client";

import { useRef, useState, ViewTransition, type CSSProperties, type PointerEvent } from "react";
import type { PartSize } from "@/lib/vitrina/part-title";
import { Photo } from "../../photo";

/** Unde e tabla în poză, în unități de 1/120 din lățimea ei. */
type Bounds = { height: number; left: number; top: number; right: number; bottom: number };

const WIDTH = 120;

/** Marginile piesei: tot ce nu e fundal alb sau filigranul palid al furnizorului. */
function boundsOf(image: HTMLImageElement): Bounds | null {
  const height = Math.round((WIDTH * image.naturalHeight) / image.naturalWidth);
  const canvas = Object.assign(document.createElement("canvas"), { width: WIDTH, height });
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  if (!pen) return null;
  pen.drawImage(image, 0, 0, WIDTH, height);
  const { data } = pen.getImageData(0, 0, WIDTH, height);
  const box = { height, left: WIDTH, top: height, right: 0, bottom: 0 };
  for (let at = 0; at < data.length; at += 4) {
    if (data[at] + data[at + 1] + data[at + 2] > 630) continue;
    const x = (at / 4) % WIDTH;
    const y = Math.floor(at / 4 / WIDTH);
    box.left = Math.min(box.left, x);
    box.right = Math.max(box.right, x + 1);
    box.top = Math.min(box.top, y);
    box.bottom = Math.max(box.bottom, y + 1);
  }
  return box.right > box.left ? box : null;
}

/** O cotă: linia dintre două margini, cu liniuțe la capete și mărimea scrisă în mijlocul ei. */
function Measure({ from, to, at, upright, children }: { from: number; to: number; at: number; upright?: boolean; children: string }) {
  const middle = (from + to) / 2;
  const half = children.length * 1.25 + 1.5;
  // La o piesă scundă, mărimea nu încape pe linie și stă deasupra ei.
  const fits = to - from > 2 * half + 4;
  const path = upright
    ? `M${at - 2} ${from}h4M${at - 2} ${to}h4M${at} ${from}V${fits ? `${middle - half}M${at} ${middle + half}V` : ""}${to}`
    : `M${from} ${at - 2}v4M${to} ${at - 2}v4M${from} ${at}H${fits ? `${middle - half}M${middle + half} ${at}H` : ""}${to}`;
  const [x, y] = upright ? [at, fits ? middle : from - 4] : [middle, fits ? at : at + 5];
  return (
    <g>
      <path d={path} className="v-measure" style={{ "--mic": upright ? "1 0" : "0 1" } as CSSProperties} vectorEffect="non-scaling-stroke" />
      <text x={x} y={y} transform={upright && fits ? `rotate(-90 ${x} ${y})` : undefined} className="v-measure-text">
        {children}
      </text>
    </g>
  );
}

/**
 * Poza piesei, cu lupă: apăsată, se mărește unde e degetul sau mouse-ul și se
 * plimbă după el. Găurile și îndoiturile de pe tablă hotărăsc dacă e piesa bună.
 * Când denumirea spune mărimile, ele apar ca pe un desen tehnic, lângă marginile tablei.
 */
export function PartPhoto({
  id,
  src,
  alt,
  size,
  zoomIn,
  zoomOut,
}: {
  id: string;
  src: string;
  alt: string;
  size: PartSize | null;
  zoomIn: string;
  zoomOut: string;
}) {
  const [zoomed, setZoomed] = useState(false);
  const [bounds, setBounds] = useState<Bounds | null>(null);
  const photo = useRef<HTMLSpanElement>(null);

  function aim(event: PointerEvent<HTMLButtonElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const at = (value: number, start: number, length: number) =>
      `${Math.min(100, Math.max(0, ((value - start) / length) * 100))}%`;
    photo.current!.style.transformOrigin = `${at(event.clientX, box.left, box.width)} ${at(event.clientY, box.top, box.height)}`;
  }

  return (
    <button
      type="button"
      aria-pressed={zoomed}
      aria-label={zoomed ? zoomOut : zoomIn}
      onPointerDown={(event) => !zoomed && aim(event)}
      onPointerMove={(event) => zoomed && aim(event)}
      onClick={() => setZoomed(!zoomed)}
      className={`group relative block size-full overflow-hidden rounded-[inherit] ${
        zoomed ? "cursor-zoom-out touch-none" : "cursor-zoom-in"
      }`}
    >
      <span
        ref={photo}
        className={`v-schelet absolute inset-[7%] block transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${zoomed ? "scale-[2.4]" : ""}`}
      >
        <ViewTransition name={`piesa-${id}`} share="drum" enter="asezare" default="none">
          <Photo
            src={src}
            alt={alt}
            fill
            preload
            fetchPriority="high"
            decoding="sync"
            sizes="(min-width: 1024px) 50vw, 94vw"
            onLoad={(event) => size && setBounds(boundsOf(event.currentTarget))}
            className="object-contain"
          />
        </ViewTransition>
        {/* Aceeași încadrare ca poza: liniile cad exact pe marginile tablei. */}
        {size && bounds ? (
          <svg aria-hidden viewBox={`0 0 ${WIDTH} ${bounds.height}`} className="absolute inset-0 size-full overflow-visible">
            {size.height ? (
              <Measure upright from={bounds.top} to={bounds.bottom} at={bounds.right + 4}>
                {size.height}
              </Measure>
            ) : null}
            {size.length ? (
              <Measure from={bounds.left} to={bounds.right} at={bounds.bottom + 5}>
                {size.length}
              </Measure>
            ) : null}
          </svg>
        ) : null}
      </span>
      <span
        aria-hidden
        className="absolute bottom-3 right-3 grid size-11 place-items-center rounded-lg bg-(--c-surface-2) text-(--c-ink) transition-colors group-hover:bg-(--c-accent) group-hover:text-white md:bottom-4 md:right-4"
      >
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="11" cy="11" r="7" />
          <path d={zoomed ? "m20 20-3.5-3.5M8 11h6" : "m20 20-3.5-3.5M8 11h6M11 8v6"} />
        </svg>
      </span>
    </button>
  );
}
