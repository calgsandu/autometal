"use client";

import { useRouter } from "next/navigation";
import { Suspense, useState } from "react";
import { catalogCopy, catalogHref, type CatalogLocale } from "@/lib/vitrina/i18n";
import type { VehicleIndexBrand } from "@/lib/vitrina/queries";
import { SearchBox } from "./cauta/search-box";

const selectClass =
  "h-14 w-full min-w-0 cursor-pointer appearance-none rounded-lg border-2 border-(--c-line-strong)! bg-white pl-4 pr-10 text-lg text-(--c-ink) outline-none transition-colors hover:border-(--c-muted)! focus:border-(--c-accent)! disabled:cursor-not-allowed disabled:opacity-50";

function Chevron() {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="pointer-events-none absolute right-4 top-1/2 size-3.5 -translate-y-1/2 text-(--c-muted)"
    >
      <path d="m4 6 4 4 4-4" />
    </svg>
  );
}

/**
 * Căutarea de sub scena cu mașina: întâi „Marcă → Model” (cum caută clientul o piesă de
 * caroserie), iar pe al doilea tab căutarea liberă după cod sau denumire.
 */
export function VehicleFinder({
  locale,
  brands,
}: {
  locale: CatalogLocale;
  brands: VehicleIndexBrand[];
}) {
  const router = useRouter();
  const copy = catalogCopy(locale).picker;
  const [tab, setTab] = useState<"car" | "text">("car");
  const [brandSlug, setBrandSlug] = useState("");
  const [modelSlug, setModelSlug] = useState("");
  const brand = brands.find((entry) => entry.slug === brandSlug);

  const tabClass = (active: boolean) =>
    `whitespace-nowrap rounded-md px-3 py-2.5 font-semibold transition-colors max-[359px]:px-2 max-[359px]:text-sm md:px-4 md:text-lg ${
      active ? "bg-(--c-ink) text-white" : "text-(--c-muted) hover:text-(--c-ink)"
    }`;

  return (
    <div>
      <div role="tablist" className="inline-flex rounded-lg bg-(--c-hover) p-1">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "car"}
          className={tabClass(tab === "car")}
          onClick={() => setTab("car")}
        >
          {copy.byCar}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "text"}
          className={tabClass(tab === "text")}
          onClick={() => setTab("text")}
        >
          {copy.byText}
        </button>
      </div>

      {tab === "car" ? (
        <form
          className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]"
          onSubmit={(event) => {
            event.preventDefault();
            if (!brandSlug) return;
            router.push(
              catalogHref(locale, modelSlug ? `/${brandSlug}/${modelSlug}` : `/${brandSlug}`),
            );
          }}
        >
          <label className="relative min-w-0">
            <span className="sr-only">{copy.brand}</span>
            <select
              className={selectClass}
              value={brandSlug}
              onChange={(event) => {
                setBrandSlug(event.target.value);
                setModelSlug("");
              }}
            >
              <option value="">{copy.chooseBrand}</option>
              {brands.map((entry) => (
                <option key={entry.slug} value={entry.slug}>
                  {entry.name}
                </option>
              ))}
            </select>
            <Chevron />
          </label>
          <label className="relative min-w-0">
            <span className="sr-only">{copy.model}</span>
            <select
              className={selectClass}
              value={modelSlug}
              disabled={!brand}
              onChange={(event) => setModelSlug(event.target.value)}
            >
              <option value="">{brand ? copy.allModels : copy.chooseModel}</option>
              {brand?.models.map((model) => (
                <option key={model.slug} value={model.slug}>
                  {model.name}
                </option>
              ))}
            </select>
            <Chevron />
          </label>
          <button
            type="submit"
            disabled={!brandSlug}
            className="h-14 rounded-lg bg-(--c-accent) px-7 text-lg font-semibold text-white transition-colors hover:bg-(--c-accent-hover) disabled:cursor-not-allowed disabled:bg-(--c-accent)/45"
          >
            {copy.show}
          </button>
        </form>
      ) : (
        <div className="mt-3">
          <Suspense>
            <SearchBox locale={locale} autoFocus />
          </Suspense>
        </div>
      )}
    </div>
  );
}
