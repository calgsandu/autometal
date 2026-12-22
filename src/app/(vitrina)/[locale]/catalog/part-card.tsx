import Link from "next/link";
import Image from "next/image";
import { getPhotoOf } from "@/lib/vitrina/photos";
import { catalogCopy, catalogHref, type CatalogLocale } from "@/lib/vitrina/i18n";

/**
 * Cardul unei piese din vitrină (model, căutare, „alte piese”). Toate cardurile
 * au aceeași formă — zonă de imagine fixă, apoi denumire, cod, compatibilitate, preț —
 * ca grila să stea dreaptă și când doar unele piese au poză. Fără etichete,
 * puncte sau contoare: doar textul de care are nevoie cumpărătorul.
 */
export async function PartCard({
  locale,
  part,
  meta,
  eager = false,
}: {
  locale: CatalogLocale;
  part: {
    id: string;
    code: string | null;
    description: string;
    isLocal: boolean;
    fitLabel?: string;
    priceLei: number | null;
  };
  /** Rândul mic de sub denumire: compatibilitatea sau mașina + tipul. */
  meta?: string;
  /** Cardurile din primul ecran: poza pornește odată cu pagina. */
  eager?: boolean;
}) {
  const image = (await getPhotoOf())(part);
  const subtitle = meta ?? part.fitLabel;
  const copy = catalogCopy(locale).common;

  return (
    <Link
      href={catalogHref(locale, `/piesa/${part.id}`)}
      className="group flex h-full flex-col overflow-hidden rounded-lg bg-white transition-shadow hover:shadow-[0_0_0_3px_var(--c-accent)]"
    >
      <div className="relative aspect-[3/2] overflow-hidden bg-white md:aspect-[4/3]">
        {image ? (
          <Image
            src={image}
            alt={part.description}
            fill
            loading={eager ? "eager" : "lazy"}
            decoding={eager ? "sync" : "async"}
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
            className="object-contain p-2.5 md:p-3"
          />
        ) : (
          <PartPlaceholder locale={locale} />
        )}
      </div>
      <div className="flex flex-1 flex-col px-3 pb-3 pt-2 md:p-4">
        <p className="line-clamp-2 text-base font-semibold leading-snug text-(--c-ink) group-hover:text-(--c-accent) md:text-lg md:leading-snug">
          {part.description}
        </p>
        <div className="mt-auto pt-1.5 text-sm md:pt-2 md:text-[0.9375rem] text-(--c-muted)">
          {part.code ? <p className="truncate">{part.code}</p> : null}
          {subtitle ? <p className="line-clamp-1">{subtitle}</p> : null}
          {part.isLocal ? <p>{copy.local}</p> : null}
          {part.priceLei != null ? (
            <p className="mt-2 text-lg font-bold tabular-nums text-(--c-ink)">
              {copy.price(part.priceLei)}
            </p>
          ) : null}
        </div>
      </div>
    </Link>
  );
}

/** Piesa fără poză: logo estompat, nu o poză de categorie care ar putea înșela. */
export function PartPlaceholder({ locale }: { locale: CatalogLocale }) {
  return (
    <div className="absolute inset-0 grid place-items-center bg-(--c-surface-2)">
      <div className="flex flex-col items-center gap-2">
        <Image
          src="/logo.png"
          alt=""
          width={72}
          height={48}
          className="h-9 w-auto opacity-[0.18] grayscale"
        />
        <span className="text-sm text-(--c-muted-2)">{catalogCopy(locale).common.noPhoto}</span>
      </div>
    </div>
  );
}
