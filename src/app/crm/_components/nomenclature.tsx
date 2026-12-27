import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { BrandLogo, brandLabel, brandLogoSrc } from "@/app/components/brand-logo";
import { modelCut } from "@/lib/vitrina/images";
import { slugify } from "@/lib/vitrina/slug";
import type { ShareBlock } from "./share-blocks";

/** Locul mărcii în pagină: siglele din bandă duc aici. */
export const brandAnchor = (name: string) => `marca-${slugify(name)}`;

/** Siglele mărcilor, în bandă: apeși una și sari la modelele ei. */
export function BrandJump({ brands }: { brands: { id: string; name: string }[] }) {
  return (
    <nav aria-label="Sari la marcă" className="mt-4 flex flex-wrap gap-1.5">
      {brands.map((brand) => {
        const logo = brandLogoSrc(brand.name);
        return (
          <a
            key={brand.id}
            href={`#${brandAnchor(brand.name)}`}
            title={brandLabel(brand.name)}
            className="press grid h-9 min-w-9 place-items-center rounded-[0.25rem] bg-white px-1 text-xs font-semibold text-[#1b2333] max-sm:h-10 max-sm:min-w-10"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {logo ? <img src={logo} alt="" className="size-7 object-contain" /> : null}
            <span className={logo ? "sr-only" : "px-1"}>{brandLabel(brand.name)}</span>
          </a>
        );
      })}
    </nav>
  );
}

/** Mașina decupată a modelului; fără decupaj, sigla mărcii. */
export function ModelThumb({ brand, model, className = "h-11 w-[4.75rem]" }: { brand: string; model: string; className?: string }) {
  const cut = modelCut(slugify(brand), slugify(model));
  const logo = cut ? null : brandLogoSrc(brand);
  return (
    <span className={`relative grid shrink-0 place-items-center ${className}`}>
      {cut ? (
        <Image src={cut.src} alt="" fill sizes="96px" className="object-contain" />
      ) : logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logo} alt="" loading="lazy" className="size-8 object-contain opacity-60 grayscale dark:rounded-[0.25rem] dark:bg-white dark:p-0.5" />
      ) : null}
    </span>
  );
}

/** Capul grupului unei mărci: sigla, numele și cât ține de ea. */
export function BrandHead({ name, note }: { name: string; note: string }) {
  return (
    <header className="flex items-center gap-3 border-b border-(--c-line-2) bg-(--c-surface-2) px-4 py-2">
      <BrandLogo name={name} className="size-7" />
      <div className="flex flex-wrap items-baseline gap-x-3">
        <h2 className="text-base font-semibold">{brandLabel(name)}</h2>
        <p className="text-sm text-(--c-muted)">{note}</p>
      </div>
    </header>
  );
}

/** Un rând de nomenclator: poza, numele, cât din catalog ține de el și butoanele. */
export function NameRow({
  thumb,
  href,
  name,
  note,
  share,
  actions,
}: {
  thumb: ReactNode;
  /** Piesele lui, în Produse. */
  href?: string;
  name: string;
  note: ReactNode;
  /** Partea lui față de cel mai mare, între 0 și 1. */
  share?: number;
  actions?: ReactNode;
}) {
  return (
    <li>
      <div className="flex min-w-0 items-center gap-3">
        {thumb}
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold" title={name}>
            {href ? <Link href={href} className="underline-offset-4 hover:underline">{name}</Link> : name}
          </p>
          <p className="truncate text-xs text-(--c-muted)">{note}</p>
          {share !== undefined ? (
            <span className="crm-bar mt-1.5" aria-hidden="true">
              <span style={{ width: `${share * 100}%` }} />
            </span>
          ) : null}
        </div>
      </div>
      {actions ? <div className="crm-acts flex gap-1.5">{actions}</div> : null}
    </li>
  );
}

/** Primii câțiva pe nume, restul adunați într-un singur bloc. */
export function topShares(rows: (ShareBlock & { amount: number })[], shown: number, restName: (count: number) => string, restValue: (amount: number) => string) {
  const sorted = rows.toSorted((a, b) => b.amount - a.amount);
  const rest = sorted.slice(shown);
  if (rest.length < 2) return sorted;
  const amount = rest.reduce((sum, row) => sum + row.amount, 0);
  return [...sorted.slice(0, shown), { key: "rest", name: restName(rest.length), value: restValue(amount), amount }];
}
