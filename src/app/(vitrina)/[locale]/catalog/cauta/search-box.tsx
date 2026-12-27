"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import {
  catalogCopy,
  catalogHref,
  type CatalogLocale,
} from "@/lib/vitrina/i18n";

export function SearchBox({
  locale,
  autoFocus = true,
  live = false,
}: {
  locale: CatalogLocale;
  autoFocus?: boolean;
  /** Pe pagina de căutare, rezultatele vin în timp ce scrii. */
  live?: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const query = searchParams.get("q") ?? "";
  const [value, setValue] = useState(query);
  // Ce căutare a pornit de aici: adresa ajunge din urmă și nu are voie să șteargă ce scrii.
  const [sent, setSent] = useState(query);
  const [seen, setSeen] = useState(query);
  if (query !== seen) {
    setSeen(query);
    // O categorie apăsată sau butonul „înapoi” schimbă căutarea din afara câmpului.
    if (query !== sent) {
      setSent(query);
      setValue(query);
    }
  }
  const [pending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const copy = catalogCopy(locale).search;

  const search = useCallback(
    (text: string, replace: boolean) => {
      const base = catalogHref(locale, "/cauta");
      const href = text ? `${base}?q=${encodeURIComponent(text)}` : base;
      setSent(text);
      startTransition(() => (replace ? router.replace(href, { scroll: false }) : router.push(href)));
    },
    [locale, router],
  );

  useEffect(() => {
    const text = value.trim();
    if (!live || text === sent || text.length === 1) return;
    const timer = setTimeout(() => search(text, true), 350);
    return () => clearTimeout(timer);
  }, [live, value, sent, search]);

  return (
    <form
      role="search"
      className="flex items-center gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        search(value.trim(), live);
      }}
    >
      <label className="flex h-14 min-w-0 flex-1 items-center gap-3 rounded-lg border-2 border-(--c-line-strong)! bg-white pl-4 pr-1.5 transition-colors focus-within:border-(--c-accent)!">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          className={`size-5 shrink-0 ${pending ? "animate-spin text-(--c-accent)" : "text-(--c-muted-2)"}`}
          aria-hidden
        >
          {pending ? (
            <path d="M12 4a8 8 0 1 1-8 8" />
          ) : (
            <>
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </>
          )}
        </svg>
        <span className="sr-only">{copy.button}</span>
        <input
          ref={inputRef}
          autoFocus={autoFocus}
          type="search"
          enterKeyHint="search"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={copy.placeholder}
          className="w-full min-w-0 bg-transparent text-lg text-(--c-ink) outline-none! placeholder:text-(--c-muted-2) [&::-webkit-search-cancel-button]:hidden"
        />
        {value ? (
          <button
            type="button"
            onClick={() => {
              setValue("");
              inputRef.current?.focus();
            }}
            className="grid size-9 shrink-0 place-items-center rounded-lg text-(--c-muted-2) transition-colors hover:bg-(--c-hover) hover:text-(--c-ink)"
            aria-label={copy.clear}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="size-4" aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        ) : null}
      </label>
      <button
        type="submit"
        className="v-press h-14 shrink-0 rounded-lg bg-(--c-accent) px-5 font-semibold text-white hover:bg-(--c-accent-hover) sm:px-7"
      >
        {copy.button}
      </button>
    </form>
  );
}
