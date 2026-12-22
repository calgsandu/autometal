import Link from "next/link";
import { getPhotoOf } from "@/lib/vitrina/photos";
import { catalogCopy, catalogHref, type CatalogLocale } from "@/lib/vitrina/i18n";
import { Tile } from "./tile";

type Part = { id: string; code: string | null; description: string; isLocal: boolean; priceLei: number | null };

/** O piesă dintr-o listă, cu rândul mic de sub nume: codul sau mașina, ce nu scrie deja pe pagină. */
export type ListedPart = { part: Part; note?: string | null };

/** Piesa cu poză: placa albă, numele și cel mult un rând mic. */
export async function PartCard({
  locale,
  part,
  note,
  eager,
}: ListedPart & { locale: CatalogLocale; eager?: boolean }) {
  const copy = catalogCopy(locale).common;
  return (
    <Tile
      href={catalogHref(locale, `/piesa/${part.id}`)}
      name={part.description}
      image={(await getPhotoOf())(part)}
      sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
      eager={eager}
    >
      {note ? <span className="mt-0.5 block leading-snug text-(--c-muted) max-md:text-sm">{note}</span> : null}
      {part.isLocal ? <span className="block text-(--c-muted) max-md:text-sm">{copy.local}</span> : null}
      {part.priceLei != null ? (
        <span className="mt-1.5 block text-lg font-bold tabular-nums">{copy.price(part.priceLei)}</span>
      ) : null}
    </Tile>
  );
}

/** Piesa fără poză: un rând, nu o placă goală. */
function PartRow({ locale, part, note }: ListedPart & { locale: CatalogLocale }) {
  const copy = catalogCopy(locale).common;
  const side = [note, part.isLocal ? copy.local : null].filter(Boolean).join(", ");
  return (
    <Link
      href={catalogHref(locale, `/piesa/${part.id}`)}
      className="flex h-full items-center justify-between gap-4 rounded-lg bg-white px-4 py-3 transition-shadow hover:shadow-[0_0_0_3px_var(--c-accent)] md:px-5 md:py-4"
    >
      <span className="min-w-0">
        <span className="block font-semibold leading-snug md:text-lg md:leading-snug">{part.description}</span>
        {side ? <span className="mt-0.5 block text-(--c-muted) max-md:text-sm">{side}</span> : null}
      </span>
      {part.priceLei != null ? (
        <span className="shrink-0 text-lg font-bold tabular-nums">{copy.price(part.priceLei)}</span>
      ) : null}
    </Link>
  );
}

/** Lista de piese a unei pagini: întâi cele cu poză, apoi restul pe rânduri. */
export async function PartList({ locale, parts }: { locale: CatalogLocale; parts: ListedPart[] }) {
  const photoOf = await getPhotoOf();
  const pictured = parts.filter(({ part }) => photoOf(part));
  const plain = parts.filter(({ part }) => !photoOf(part));
  const tiles = pictured.length > 0 && (
    <ul key="tiles" className="grid grid-cols-2 gap-x-2.5 gap-y-5 sm:grid-cols-3 sm:gap-x-4 sm:gap-y-8 lg:grid-cols-4">
      {pictured.map((entry, index) => (
        <li key={entry.part.id}>
          <PartCard locale={locale} {...entry} eager={index < 4} />
        </li>
      ))}
    </ul>
  );
  const rows = plain.length > 0 && (
    <ul key="rows" className="grid gap-2 md:grid-cols-2 md:gap-3">
      {plain.map((entry) => (
        <li key={entry.part.id}>
          <PartRow locale={locale} {...entry} />
        </li>
      ))}
    </ul>
  );
  return (
    <div className="space-y-9 md:space-y-14">
      {/* La căutare prima e cea mai potrivită: dacă n-are poză, rândurile stau deasupra. */}
      {plain[0] === parts[0] ? [rows, tiles] : [tiles, rows]}
    </div>
  );
}
