import Link from "next/link";
import { Tile } from "./tile";

type Item = { href: string; name: string; image: string | null };

/** Categoriile: cu poza unei piese din ele, iar cele fără poză bună doar cu numele. */
export function TypeGrid({ items }: { items: Item[] }) {
  const pictured = items.filter((item) => item.image);
  const plain = items.filter((item) => !item.image);
  return (
    <div className="space-y-9 md:space-y-14">
      {pictured.length > 0 ? (
        <ul className="grid grid-cols-2 gap-x-2.5 gap-y-5 sm:grid-cols-3 sm:gap-x-4 sm:gap-y-8 lg:grid-cols-5">
          {pictured.map((item, index) => (
            <li key={item.href}>
              <Tile {...item} sizes="(min-width: 1024px) 20vw, (min-width: 640px) 33vw, 50vw" eager={index < 10} />
            </li>
          ))}
        </ul>
      ) : null}
      {plain.length > 0 ? (
        <ul className="grid grid-cols-2 gap-x-2.5 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-5">
          {plain.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className="block py-2.5 font-semibold leading-snug transition-colors hover:text-(--c-accent) md:text-lg md:leading-snug"
              >
                {item.name}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
