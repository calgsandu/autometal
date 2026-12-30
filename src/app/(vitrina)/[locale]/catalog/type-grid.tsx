import Link from "next/link";
import { Tile, type TypeItem } from "./tile";

/** Câte piese stau în față, pe perete; celelalte vin sub ele, pe rânduri. */
const FRONT = 3;

/**
 * Categoriile, așezate ca mașinile unei mărci: în fața peretelui cele cu mai multe piese,
 * restul pe locurile lor, iar cele fără poză bună doar cu numele.
 */
export function TypeGrid({ items }: { items: TypeItem[] }) {
  const front = items.filter((item) => item.cut).slice(0, FRONT);
  const pictured = items.filter((item) => (item.cut || item.photo) && !front.includes(item));
  const plain = items.filter((item) => !item.cut && !item.photo);
  return (
    <>
      <div className="v-wall v-wall-fresh mt-7 [--floor:3.4rem] [--paint:calc((100%_-_var(--floor))_*_0.84)] md:mt-5 md:[--floor:5.2rem]">
        <ul className="v-side relative z-10 grid grid-cols-[1fr_1.55fr_1fr] items-end gap-x-4 md:gap-x-14">
          {front.map((item, index) => (
            // Cea cu cele mai multe piese stă la mijloc, între celelalte două.
            <li key={item.href} className={index === 1 ? "-order-1" : undefined}>
              <Tile
                item={item}
                place={index === 0 ? "lead" : "wall"}
                sizes={index === 0 ? "(min-width: 768px) 40vw, 44vw" : "(min-width: 768px) 24vw, 28vw"}
                eager
              />
            </li>
          ))}
        </ul>
      </div>
      <div className="v-side pb-14 pt-5 md:pb-28 md:pt-9">
        <ul className="grid grid-cols-3 gap-x-3 gap-y-6 md:gap-x-8 md:gap-y-12 lg:grid-cols-4">
          {pictured.map((item, index) => (
            <li key={item.href}>
              <Tile item={item} sizes="(min-width: 1024px) 300px, 32vw" eager={index < 4} />
            </li>
          ))}
        </ul>
        {plain.length > 0 ? (
          <ul className="mt-8 columns-2 gap-x-6 sm:columns-3 md:mt-14 lg:columns-4 lg:gap-x-14">
            {plain.map((item) => (
              <li key={item.href} className="break-inside-avoid">
                <Link
                  href={item.href}
                  className="flex min-h-11 items-baseline justify-between gap-3 py-2 font-medium leading-snug transition-colors hover:text-(--c-accent) md:text-lg md:leading-snug"
                >
                  {item.name}
                  <span className="font-normal text-(--c-muted-2)">{item.count}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </>
  );
}
