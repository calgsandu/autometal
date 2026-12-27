import Image from "next/image";

/** Plăcuța albă din fața numelui unui filtru: o piesă din categorie sau emblema mărcii. */
export function TabThumb({ src }: { src: string | null }) {
  return src ? (
    <span className="relative block h-9 w-12 shrink-0 overflow-hidden rounded-md bg-white md:h-10 md:w-14">
      <Image src={src} alt="" fill sizes="56px" className="object-contain p-0.5" />
    </span>
  ) : null;
}
