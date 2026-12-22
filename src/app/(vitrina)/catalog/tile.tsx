import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";

/**
 * Elementul listelor din vitrină (categorii, piese): poza pe o placă albă și
 * numele dedesubt, ca pe raftul de pe prima pagină.
 */
export function Tile({
  href,
  name,
  image,
  sizes,
  eager = false,
  children,
}: {
  href: string;
  name: string;
  image: string | null;
  sizes: string;
  /** Plăcile din primul ecran: poza pornește odată cu pagina. */
  eager?: boolean;
  /** Ce mai scrie sub nume. */
  children?: ReactNode;
}) {
  return (
    <Link href={href} className="group block">
      <span className="relative block aspect-[4/3] overflow-hidden rounded-lg bg-white transition-shadow group-hover:shadow-[0_0_0_3px_var(--c-accent)]">
        {image ? (
          <Image
            src={image}
            alt={name}
            fill
            loading={eager ? "eager" : "lazy"}
            decoding={eager ? "sync" : "async"}
            sizes={sizes}
            className="object-contain p-2.5 md:p-4"
          />
        ) : (
          <NoPhoto />
        )}
      </span>
      <span className="mt-2 block font-semibold leading-snug transition-colors group-hover:text-(--c-accent) md:mt-2.5 md:text-lg md:leading-snug">
        {name}
      </span>
      {children}
    </Link>
  );
}

/** Fără poză: logo estompat, nu o poză de categorie care ar putea înșela. */
export function NoPhoto() {
  return (
    <span className="absolute inset-0 grid place-items-center">
      <Image src="/logo.png" alt="" width={72} height={48} className="h-9 w-auto opacity-15 grayscale" />
    </span>
  );
}
