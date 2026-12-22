"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useLayoutEffect, useState, type MouseEvent, type ReactNode } from "react";
import { catalogCopy, type CatalogLocale } from "@/lib/vitrina/i18n";
import { Strip } from "../../strip";

/**
 * Taburile pe tipuri și piesele de sub ele. Pagina vine gata făcută, cu toate
 * piesele; `?tip=` se citește aici, în browser, deci filtrul nu așteaptă serverul.
 */
export function PartsByType({
  locale,
  base,
  groups,
}: {
  locale: CatalogLocale;
  base: string;
  groups: { slug: string; type: string; parts: ReactNode }[];
}) {
  const copy = catalogCopy(locale);
  const [tip, setTip] = useState<string | null>(null);
  // Un tip necunoscut în URL (link vechi) arată toate piesele, nu o pagină goală.
  const active = groups.some((group) => group.slug === tip) ? tip : null;

  const tab = (slug: string | null, label: string) => {
    const href = slug ? `${base}?tip=${encodeURIComponent(slug)}` : base;
    return (
      <li key={slug ?? ""} className="shrink-0">
        <a
          href={href}
          aria-current={active === slug ? "true" : undefined}
          onClick={(event: MouseEvent) => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            window.history.pushState(null, "", href);
          }}
          // Filtrele sunt taburi de text cu linie sub cel activ, nu pastile. Linia e umbră:
          // `border-transparent` nu trece de regula nelayerizată din UI-ul Neon Auth.
          className={`block whitespace-nowrap py-4 font-semibold transition-colors ${
            active === slug
              ? "text-(--c-ink) shadow-[inset_0_-4px_0_var(--c-accent)]"
              : "text-(--c-muted) hover:text-(--c-ink)"
          }`}
        >
          {label}
        </a>
      </li>
    );
  };

  return (
    <>
      {/* Singură în Suspense: altfel piesele ar lipsi din pagina gata făcută. */}
      <Suspense fallback={null}>
        <TipFromUrl onChange={setTip} />
      </Suspense>

      <div className="sticky top-16 z-30 border-y border-(--c-line) bg-white">
        <div className="mx-auto flex max-w-7xl items-center gap-6 px-5 sm:px-8">
          <nav aria-label={copy.model.categories} className="min-w-0 flex-1">
            <Strip locale={locale} listClassName="gap-6">
              {tab(null, copy.common.all)}
              {groups.map((group) => tab(group.slug, group.type))}
            </Strip>
          </nav>
        </div>
      </div>

      <section className="mx-auto max-w-7xl px-5 pb-12 pt-7 sm:px-8 md:pb-28 md:pt-14">
        <div className="flex flex-col gap-9 md:gap-16">
          {groups.map((group) => (
            <div
              key={group.slug}
              id={group.slug}
              hidden={active !== null && active !== group.slug}
              className="scroll-mt-36"
            >
              <h2 className="v-display text-[1.75rem] leading-none md:text-5xl">{group.type}</h2>
              <div className="mt-4 grid grid-cols-2 gap-2.5 md:mt-5 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
                {group.parts}
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

function TipFromUrl({ onChange }: { onChange: (tip: string | null) => void }) {
  const tip = useSearchParams().get("tip");
  useLayoutEffect(() => onChange(tip), [tip, onChange]);
  return null;
}
