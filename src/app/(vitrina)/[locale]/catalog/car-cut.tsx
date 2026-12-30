import { ViewTransition, type CSSProperties } from "react";
import type { CarCut } from "@/lib/vitrina/images";
import { Photo } from "./photo";

/** O singură poză de model, sub trei forme: decupată, întreagă (fără decupaj) sau deloc. */
export type CarPicture = { cut: CarCut | null; photo: string | null; logo: string | null };

/**
 * Mașina unui model, așezată pe podeaua cadrului în care stă. Aceeași mașină de pe
 * două pagini are același nume de tranziție, deci merge dintr-un loc în celălalt.
 */
export function CarCutout({
  id,
  picture,
  alt = "",
  sizes,
  arrive = false,
  className = "",
}: {
  /** `<marcă>-<model>`; lipsește unde aceeași mașină mai apare o dată pe pagină. */
  id?: string;
  picture: CarPicture;
  alt?: string;
  sizes: string;
  /** Mașina paginii: se încarcă întâi, iar când vii din altă parte a site-ului, intră în cadru. */
  arrive?: boolean;
  className?: string;
}) {
  const { cut, photo, logo } = picture;
  const image = cut ? (
    <span className="v-schelet v-schelet-masina absolute inset-0 block" style={{ "--face": cut.face } as CSSProperties}>
      <Photo
        src={cut.src}
        alt={alt}
        fill
        preload={arrive}
        fetchPriority={arrive ? "high" : undefined}
        decoding={arrive ? "sync" : "async"}
        sizes={sizes}
        className="v-car-cut object-contain object-bottom"
      />
    </span>
  ) : photo ? (
    <span className="v-schelet absolute inset-0 block overflow-hidden rounded-lg">
      <Photo src={photo} alt={alt} fill sizes={sizes} className="object-cover" />
    </span>
  ) : logo ? (
    <span className="v-sign">
      <Photo src={logo} alt="" width={160} height={100} className="size-full object-contain" />
    </span>
  ) : null;

  const box = <span className={`relative block ${className}`}>{image}</span>;
  return id && cut ? (
    <ViewTransition name={`masina-${id}`} share="drum" enter={arrive ? "sosire" : "none"} default="none">
      {box}
    </ViewTransition>
  ) : (
    box
  );
}
