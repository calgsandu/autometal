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
  // Doar rânduri întregi: trei pe telefon, patru pe ecranul lat. Ce rămâne trece la cuvinte.
  const whole = (columns: number) => pictured.length - (pictured.length % columns);
  const places = items
    .filter((item) => !front.includes(item))
    .map((item) => {
      const index = pictured.indexOf(item);
      return { item, small: index >= 0 && index < whole(3), large: index >= 0 && index < whole(4) };
    });
  const parked = places.filter(({ small, large }) => small || large);
  const words = places.filter(({ small, large }) => !small || !large);
  /** Pe care ecrane se vede: și cel mic și cel lat, sau doar unul. */
  const only = (small: boolean, large: boolean) => (small && large ? "" : small ? "lg:hidden" : "max-lg:hidden");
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
      <ul className="v-side v-lot grid grid-cols-3 gap-x-3 gap-y-6 pt-5 [--loc:0.75rem] md:gap-x-8 md:gap-y-12 md:pt-9 md:[--loc:2rem] lg:grid-cols-4">
        {parked.map(({ item, small, large }, index) => (
          <li key={item.href} className={only(small, large)}>
            <Tile item={item} sizes="(min-width: 1024px) 300px, 32vw" eager={index < 4} />
          </li>
        ))}
      </ul>
      {/* Pe telefon, două coloane; pe ecranul lat, cuvinte puse unul după altul, ca pe prima pagină. */}
      {words.length > 0 ? (
        <ul className="v-side mt-8 gap-x-6 max-lg:columns-2 md:mt-16 md:max-lg:columns-3 lg:flex lg:flex-wrap lg:gap-x-9 lg:gap-y-1">
          {words.map(({ item, small, large }) => (
            <li key={item.href} className={`break-inside-avoid ${only(!small, !large)}`}>
              <Link
                href={item.href}
                className="group flex min-h-11 items-baseline justify-between gap-3 py-2 font-medium leading-snug lg:gap-1.5 lg:text-2xl lg:font-semibold lg:leading-snug lg:tracking-[-0.025em]"
              >
                <span className="transition-colors group-hover:text-(--c-accent)">{item.name}</span>
                <span className="font-normal text-(--c-muted-2) lg:text-base lg:tracking-normal">{item.count}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="h-14 md:h-28" />
    </>
  );
}
