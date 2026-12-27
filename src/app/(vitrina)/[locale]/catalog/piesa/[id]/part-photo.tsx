"use client";

import { useRef, useState, ViewTransition, type PointerEvent } from "react";
import Image from "next/image";

/**
 * Poza piesei, cu lupă: apăsată, se mărește unde e degetul sau mouse-ul și se
 * plimbă după el. Găurile și îndoiturile de pe tablă hotărăsc dacă e piesa bună.
 */
export function PartPhoto({
  id,
  src,
  alt,
  zoomIn,
  zoomOut,
}: {
  id: string;
  src: string;
  alt: string;
  zoomIn: string;
  zoomOut: string;
}) {
  const [zoomed, setZoomed] = useState(false);
  const photo = useRef<HTMLSpanElement>(null);

  function aim(event: PointerEvent<HTMLButtonElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const at = (value: number, start: number, size: number) =>
      `${Math.min(100, Math.max(0, ((value - start) / size) * 100))}%`;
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
      className={`group relative block aspect-[8/5] w-full overflow-hidden rounded-lg md:aspect-[4/3] ${
        zoomed ? "cursor-zoom-out touch-none" : "cursor-zoom-in"
      }`}
    >
      <span
        ref={photo}
        className={`absolute inset-0 block transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${zoomed ? "scale-[2.4]" : ""}`}
      >
        <ViewTransition name={`piesa-${id}`} share="drum" enter="asezare" default="none">
          <Image
            src={src}
            alt={alt}
            fill
            priority
            decoding="sync"
            sizes="(min-width: 1024px) 55vw, 100vw"
            className="v-part object-contain"
          />
        </ViewTransition>
      </span>
      <span
        aria-hidden
        className="absolute bottom-0 right-0 grid size-11 place-items-center rounded-lg bg-(--c-surface-2) text-(--c-ink) transition-colors group-hover:bg-(--c-accent) group-hover:text-white"
      >
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="11" cy="11" r="7" />
          <path d={zoomed ? "m20 20-3.5-3.5M8 11h6" : "m20 20-3.5-3.5M8 11h6M11 8v6"} />
        </svg>
      </span>
    </button>
  );
}
