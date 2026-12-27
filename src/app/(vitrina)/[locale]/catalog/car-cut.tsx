import { ViewTransition, type CSSProperties } from "react";
import Image from "next/image";
import type { CarCut } from "@/lib/vitrina/images";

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
  eager = false,
  arrive = false,
  className = "",
}: {
  /** `<marcă>-<model>`; lipsește unde aceeași mașină mai apare o dată pe pagină. */
  id?: string;
  picture: CarPicture;
  alt?: string;
  sizes: string;
  /** Mașinile din primul ecran pornesc odată cu pagina. */
  eager?: boolean;
  /** Intră în cadru la deschiderea paginii. */
  arrive?: boolean;
  className?: string;
}) {
  const { cut, photo, logo } = picture;
  const image = cut ? (
    <span
      className={`absolute inset-0 block ${arrive ? "v-arrive" : ""}`}
      style={{ "--face": cut.face } as CSSProperties}
    >
      <Image
        src={cut.src}
        alt={alt}
        fill
        priority={arrive}
        loading={arrive ? undefined : eager ? "eager" : "lazy"}
        decoding={eager || arrive ? "sync" : "async"}
        sizes={sizes}
        className="v-car-cut object-contain object-bottom"
      />
    </span>
  ) : photo ? (
    <span className="absolute inset-0 block overflow-hidden rounded-lg">
      <Image src={photo} alt={alt} fill sizes={sizes} className="object-cover" />
    </span>
  ) : logo ? (
    <span className="absolute inset-x-[28%] inset-y-[22%] grid place-items-center rounded-lg bg-white p-[8%]">
      <Image src={logo} alt="" width={160} height={100} className="size-full object-contain" />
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
