import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { Suspense } from "react";
import { IBM_Plex_Sans } from "next/font/google";
import { COMPANY } from "@/lib/company";
import { STORE } from "@/lib/store";
import { catalogCopy, catalogHref, localeOf } from "@/lib/vitrina/i18n";
import { DriveCar } from "./drive-car";
import { LanguageSwitcher } from "./language-switcher";
import { PhoneIcon } from "./phone-icon";
import { SoftNav } from "./soft-nav";
import { VEHICLES } from "./vehicles";

// O singură familie, cu lățime variabilă: titlurile sunt varianta îngustă (`.v-display`).
// Are și chirilice, deci rusa arată la fel ca româna.
const font = IBM_Plex_Sans({
  variable: "--font-vitrina",
  subsets: ["latin", "latin-ext", "cyrillic"],
  axes: ["wdth"],
});

type Params = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const locale = await localeOf(params);
  const copy = catalogCopy(locale).metadata;
  return {
    title: copy.title,
    description: copy.description,
    alternates: {
      canonical: catalogHref(locale),
      languages: { ro: catalogHref("ro"), ru: catalogHref("ru") },
    },
  };
}

export default async function VitrinaLayout({
  children,
  params,
}: Readonly<{ children: React.ReactNode }> & Params) {
  const locale = await localeOf(params);
  const copy = catalogCopy(locale);
  return (
    <div
      lang={locale}
      className={`vitrina ${font.variable} min-h-screen bg-(--c-bg) text-(--c-ink) selection:bg-(--c-accent) selection:text-white`}
    >
      {/* Layoutul rădăcină e comun și gata făcut, deci scrie mereu `lang="ro"`. */}
      {locale === "ru" ? (
        <script dangerouslySetInnerHTML={{ __html: 'document.documentElement.lang="ru"' }} />
      ) : null}
      <SoftNav />
      <header className="fixed inset-x-0 top-0 z-50 bg-white" style={{ viewTransitionName: "antet" }}>
        <nav className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-8">
          <Link href={catalogHref(locale)} className="flex items-center gap-2.5">
            <Image
              src="/logo.png"
              alt="Autometal"
              width={48}
              height={32}
              loading="eager"
              decoding="sync"
              className="h-7 w-10 shrink-0 object-contain sm:h-8 sm:w-12"
            />
            <span className="v-display whitespace-nowrap text-[1.55rem] leading-none">Autometal</span>
          </Link>
          <div className="hidden items-center gap-6 font-medium text-(--c-muted) md:flex">
            <Link
              href={catalogHref(locale, "#marci")}
              className="v-link hover:text-(--c-ink)"
            >
              {copy.nav.brands}
            </Link>
            <Link
              href={catalogHref(locale, "#categorii")}
              className="v-link hover:text-(--c-ink)"
            >
              {copy.nav.categories}
            </Link>
            <Link
              href={catalogHref(locale, "#magazin")}
              className="v-link hover:text-(--c-ink)"
            >
              {copy.nav.shop}
            </Link>
          </div>
          <div className="flex items-center gap-3 sm:gap-4">
            <a
              href={STORE.phoneHref}
              aria-label={`${copy.common.call} ${STORE.phone}`}
              className="flex items-center gap-2 whitespace-nowrap font-semibold transition-colors hover:text-(--c-accent) max-lg:grid max-lg:size-11 max-lg:place-items-center max-lg:rounded-lg max-lg:bg-(--c-surface-2)"
            >
              <PhoneIcon className="size-5 text-(--c-accent)" />
              <span className="max-lg:hidden">{STORE.phone}</span>
            </a>
            <Suspense fallback={null}>
              <LanguageSwitcher locale={locale} />
            </Suspense>
            <Link
              href={catalogHref(locale, "/cauta")}
              className="v-press whitespace-nowrap rounded-lg bg-(--c-accent) px-4 py-2.5 text-base font-semibold text-white hover:bg-(--c-accent-hover)"
            >
              {copy.nav.search}
            </Link>
          </div>
        </nav>
      </header>

      <main className="w-full max-w-full overflow-x-clip">{children}</main>

      {/* Povestea se închide aici: mașina ruginită de pe prima pagină pleacă reparată. */}
      <footer className="v-blue overflow-hidden bg-(--c-deep) text-white">
        <div className="v-road relative">
          <div className="relative z-10 mx-auto max-w-7xl px-5 pt-12 sm:px-8 md:pt-24">
            <p className="v-display text-[clamp(2.2rem,5.6vw,4.75rem)] leading-none">{copy.footer.question}</p>
            <p className="mt-3 text-lg text-white/85 md:mt-4 md:text-2xl">{copy.footer.answer}</p>
            <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-4">
              <a
                href={STORE.phoneHref}
                className="v-display v-press flex items-center gap-3 whitespace-nowrap rounded-lg bg-white px-5 py-3.5 text-2xl leading-none text-(--c-deep) hover:bg-[#dbe3f5] md:px-6 md:py-4 md:text-4xl"
              >
                <PhoneIcon className="size-[0.8em] text-(--c-accent)" />
                {STORE.phone}
              </a>
              <Link
                href={catalogHref(locale, "/cauta")}
                className="text-lg font-semibold underline decoration-white/50 md:text-xl decoration-2 underline-offset-4 transition-colors hover:decoration-white"
              >
                {copy.footer.search}
              </Link>
            </div>
          </div>
          <div className="v-ground mt-7 md:-mt-16 lg:-mt-32">
            <DriveCar
              vehicle={VEHICLES.find((vehicle) => vehicle.id === "t4")!}
              body="t4-curat"
              className="v-drive-scroll ml-auto mr-[4vw] w-[72vw] [--drum:0.55] md:w-[46vw] md:max-w-[52rem]"
            />
          </div>
        </div>
        <div className="mx-auto max-w-7xl px-5 pb-8 sm:px-8">
          <div className="flex flex-col gap-2 pt-6 text-base text-white/80 md:flex-row md:items-center md:justify-between">
            <p>
              © {new Date().getFullYear()} {COMPANY.legalName}
            </p>
            <p>{COMPANY.address}</p>
            {/* Creditul studioului. Sta doar in layout-ul catalogului, deci nu apare
                in CRM sau pe fluxul de autentificare. */}
            <a
              href="https://tasta.dev"
              className="group inline-flex items-center gap-1.5 transition-colors hover:text-white"
            >
              <span>Aplicație de</span>
              <svg
                width="15"
                height="15"
                viewBox="0 0 100 100"
                aria-hidden="true"
                className="transition-transform duration-150 group-hover:translate-y-[2px]"
              >
                <mask id="tasta-keycap" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
                  <rect x="2" y="2" width="96" height="96" rx="18" fill="#fff" />
                  <rect x="20" y="20" width="60" height="60" rx="10" stroke="#000" strokeWidth="5" fill="none" />
                  <path d="M36 34 H64 V42 H54 V66 H46 V42 H36 Z" fill="#000" />
                </mask>
                <rect x="2" y="2" width="96" height="96" rx="18" fill="currentColor" mask="url(#tasta-keycap)" />
              </svg>
              <span className="border-b border-current pb-px font-semibold">Tasta</span>
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
