import Image from "next/image";

/** Poza mică din fața numelui unui filtru: o piesă din categorie sau emblema mărcii. */
export function TabThumb({ src, className = "" }: { src: string | null; className?: string }) {
  return src ? (
    <span className={`relative block h-9 w-12 shrink-0 md:h-10 md:w-14 ${className}`}>
      <Image src={src} alt="" fill sizes="56px" className="object-contain p-0.5" />
    </span>
  ) : null;
}
