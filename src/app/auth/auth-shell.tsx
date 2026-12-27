import Image from "next/image";
import type { ReactNode } from "react";

/**
 * Intrarea în CRM: peretele cu piese din magazin, apoi formularul.
 * Clasa `auth-shell` rămâne pe <main>: de ea atârnă fontul și fundalul (globals.css).
 */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="auth-shell grid min-h-dvh bg-(--c-surface) max-lg:grid-rows-[auto_1fr] lg:grid-cols-[minmax(0,6fr)_minmax(27rem,5fr)]">
      <div className="auth-wall relative isolate flex items-end overflow-hidden bg-(--c-hero) text-white max-lg:h-[34dvh] max-lg:min-h-52 lg:sticky lg:top-0 lg:h-dvh">
        <Image
          src="/vitrina/raft.webp"
          alt=""
          fill
          loading="eager"
          fetchPriority="high"
          sizes="(min-width: 1024px) 110vw, 160vw"
          className="auth-wall-photo -z-20 object-cover object-[46%_62%]"
        />
        <div className="p-5 sm:p-8 lg:p-12">
          <span className="grid size-11 place-items-center rounded-lg bg-white lg:size-14">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="" className="h-6 w-8 object-contain lg:h-8 lg:w-10" />
          </span>
          <p className="mt-4 text-4xl font-semibold leading-none tracking-tight lg:mt-6 lg:text-6xl">Autometal</p>
          <p className="mt-3 max-w-[30ch] text-white/85 lg:text-lg">Catalog, stoc și vânzări într-un singur loc.</p>
        </div>
      </div>
      <div className="flex items-center justify-center px-5 py-8 sm:px-10 lg:py-12">
        <div className="motion-page w-full max-w-sm">{children}</div>
      </div>
    </main>
  );
}

export const authFieldCls =
  "field-control h-12 w-full rounded-lg border border-(--c-line-strong) bg-(--c-surface) px-3.5 text-base text-(--c-ink) outline-none placeholder:text-(--c-muted-2)";

export const authPrimaryCls =
  "button-primary inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-(--c-accent) px-5 font-semibold text-white hover:bg-(--c-accent-hover) disabled:cursor-not-allowed disabled:opacity-60";

export const authSecondaryCls =
  "button-secondary inline-flex h-12 items-center justify-center gap-2 rounded-lg border border-(--c-line-strong) bg-(--c-surface) px-5 font-semibold text-(--c-ink) hover:bg-(--c-hover) disabled:opacity-60";

export function AuthError({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-lg border border-(--c-red-line) bg-(--c-red-soft) px-3.5 py-2.5 text-sm text-(--c-red)">
      {children}
    </p>
  );
}
