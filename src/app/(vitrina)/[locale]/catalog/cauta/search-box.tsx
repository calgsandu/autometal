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
}: {
  locale: CatalogLocale;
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
    (text: string) => {
      const base = catalogHref(locale, "/cauta");
      const href = text ? `${base}?q=${encodeURIComponent(text)}` : base;
      setSent(text);
      startTransition(() => router.replace(href, { scroll: false }));
    },
    [locale, router],
  );

  // Rezultatele vin în timp ce scrii.
  useEffect(() => {
    const text = value.trim();
    if (text === sent || text.length === 1) return;
    const timer = setTimeout(() => search(text), 350);
    return () => clearTimeout(timer);
  }, [value, sent, search]);

  return (
    <form
      role="search"
      className="flex items-center gap-3 border-b-[3px] border-white/50! pb-2 transition-colors focus-within:border-white! md:gap-5 md:pb-3"
      onSubmit={(event) => {
        event.preventDefault();
        search(value.trim());
      }}
    >
      <label className="flex min-w-0 flex-1 items-center gap-3 md:gap-5">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          className={`size-6 shrink-0 md:size-10 ${pending ? "animate-spin" : ""}`}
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
          autoFocus
          type="search"
          enterKeyHint="search"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={copy.placeholder}
          className="v-query outline-none!"
        />
        {value ? (
          <button
            type="button"
            onClick={() => {
              setValue("");
              inputRef.current?.focus();
            }}
            className="v-press grid size-11 shrink-0 place-items-center rounded-lg bg-white/15 hover:bg-white/25"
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
        className="v-button v-button-white v-press max-md:hidden"
      >
        {copy.button}
      </button>
    </form>
  );
}
