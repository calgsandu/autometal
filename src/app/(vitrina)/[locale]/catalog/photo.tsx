"use client";

import Image, { type ImageProps } from "next/image";

const mark = (photo: HTMLImageElement, how: "" | "deja") => photo.hasAttribute("data-gata") || photo.setAttribute("data-gata", how);

/**
 * O poză care se arată doar întreagă: până sosește, locul ei (`v-schelet`) pulsează, apoi apare
 * lin. Semnul e `data-gata`; până pornește React, îl pune scriptul din `layout.tsx`.
 */
export function Photo({ alt, className = "", onLoad, ...props }: ImageProps) {
  return (
    <Image
      {...props}
      alt={alt}
      className={`v-photo ${className}`}
      suppressHydrationWarning
      // Poza pe care browserul o are deja se vede din prima clipă, fără să mai apară lin.
      ref={(photo: HTMLImageElement | null) => {
        if (photo) queueMicrotask(() => photo.complete && mark(photo, "deja"));
      }}
      onLoad={(event) => {
        mark(event.currentTarget, "");
        onLoad?.(event);
      }}
    />
  );
}
