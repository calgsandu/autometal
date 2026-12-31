"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { formatDateInputValue } from "@/lib/operations/date-input";

function pad(value: number) {
  return String(value).padStart(2, "0");
}

function toKey(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function shiftDay(key: string, delta: number) {
  const date = new Date(`${key}T12:00:00`);
  date.setDate(date.getDate() + delta);
  return toKey(date);
}

const navButton =
  "button-secondary inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-(--c-line) bg-(--c-surface) text-(--c-ink) hover:bg-(--c-hover)";

/**
 * Navigare pe zile: chevron înapoi/înainte + selector de dată. Folosită de
 * Vânzări și de Închiderea de zi, de aici parametrul `basePath`.
 */
export function SalesDayNav({
  dayKey,
  basePath = "/crm/vanzari",
}: {
  dayKey: string;
  basePath?: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const dayHref = (key: string) => {
    const next = new URLSearchParams(searchParams.toString());
    next.set("day", key);
    return `${basePath}?${next.toString()}`;
  };
  const todayKey = formatDateInputValue(new Date());
  const isToday = dayKey >= todayKey;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Link className={navButton} href={dayHref(shiftDay(dayKey, -1))} aria-label="Ziua precedentă">
        <ChevronLeft className="size-4" aria-hidden="true" />
      </Link>
      <input
        type="date"
        value={dayKey}
        max={todayKey}
        onChange={(event) => {
          if (event.target.value) router.push(dayHref(event.target.value));
        }}
        className="h-9 rounded-full border border-(--c-line) bg-(--c-surface) px-2.5 text-sm font-medium text-(--c-ink)"
        aria-label="Alege ziua"
      />
      {isToday ? (
        <span className={`${navButton} cursor-not-allowed opacity-40`} aria-hidden="true">
          <ChevronRight className="size-4" />
        </span>
      ) : (
        <Link className={navButton} href={dayHref(shiftDay(dayKey, 1))} aria-label="Ziua următoare">
          <ChevronRight className="size-4" aria-hidden="true" />
        </Link>
      )}
      {!isToday ? (
        <Link
          className="button-secondary h-9 content-center rounded-full border border-(--c-line) bg-(--c-surface) px-3 text-sm font-semibold text-(--c-ink) hover:bg-(--c-hover)"
          href={dayHref(todayKey)}
        >
          Azi
        </Link>
      ) : null}
    </div>
  );
}
