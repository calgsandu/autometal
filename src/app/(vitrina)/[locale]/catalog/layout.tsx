import type { Metadata } from "next";
import Form from "next/form";
import { Onest } from "next/font/google";
import Link from "next/link";
import Image from "next/image";
import { Suspense } from "react";
import { COMPANY } from "@/lib/company";
import { STORE } from "@/lib/store";
import { catalogCopy, catalogHref, localeOf } from "@/lib/vitrina/i18n";
import { DriveCar } from "./drive-car";
import { LanguageSwitcher } from "./language-switcher";
import { PhoneIcon } from "./phone-icon";
import { SearchIcon } from "./search-icon";
import { SoftNav } from "./soft-nav";
import { VEHICLES } from "./vehicles";

/** Litera vitrinei: desenată la Chișinău (Simpals), cu ș, ț și chirilice la ele acasă. */
const onest = Onest({ variable: "--font-onest", subsets: ["latin", "latin-ext", "cyrillic"] });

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
  const search = catalogHref(locale, "/cauta");
  return (
    <div
      lang={locale}
      className={`vitrina ${onest.variable} min-h-screen bg-(--c-bg) text-(--c-ink) selection:bg-(--c-accent) selection:text-white`}
    >
      {/* Layoutul rădăcină e comun și gata făcut, deci scrie mereu `lang="ro"`. */}
      {locale === "ru" ? (
        <script dangerouslySetInnerHTML={{ __html: 'document.documentElement.lang="ru"' }} />
      ) : null}
      <SoftNav />
      <header className="v-top sticky top-0 z-50 bg-white" style={{ viewTransitionName: "antet" }}>
        <nav className="v-side flex h-[4.25rem] items-center gap-3 sm:gap-5">
          <Link href={catalogHref(locale)} className="flex h-11 shrink-0 items-center gap-2.5 lg:mr-4">
            <Image
              src="/logo.png"
              alt=""
              width={48}
              height={32}
              loading="eager"
              decoding="sync"
              className="h-7 w-10 shrink-0 object-contain sm:h-8 sm:w-12"
            />
            <span className="v-display whitespace-nowrap text-2xl leading-none">Autometal</span>
          </Link>
          <div className="hidden items-center gap-7 font-medium text-(--c-muted) lg:flex">
            {(
              [
                ["#categorii", copy.nav.categories],
                ["#marci", copy.nav.brands],
                ["#magazin", copy.nav.shop],
              ] as const
            ).map(([anchor, label]) => (
              <Link key={anchor} href={catalogHref(locale, anchor)} className="v-link hover:text-(--c-ink)">
                {label}
              </Link>
            ))}
          </div>
          {/* Pe pagina de căutare rămâne doar câmpul ei, cel mare. */}
          <Form
            action={search}
            role="search"
            className="ml-auto hidden w-full max-w-sm in-[:has([data-cautare])]:invisible md:block"
          >
            <label className="flex h-11 items-center gap-2.5 rounded-lg bg-(--c-surface-2) px-3.5 transition-shadow focus-within:shadow-[inset_0_0_0_2px_var(--c-accent)]">
              <SearchIcon className="size-5 shrink-0 text-(--c-muted-2)" />
              <span className="sr-only">{copy.search.button}</span>
              <input
                type="search"
                name="q"
                enterKeyHint="search"
                placeholder={copy.search.placeholder}
                className="w-full min-w-0 text-ellipsis bg-transparent text-(--c-ink) outline-none! placeholder:text-(--c-muted-2)"
              />
            </label>
          </Form>
          <div className="flex shrink-0 items-center gap-2 max-md:ml-auto md:gap-5">
            <Link
              href={search}
              aria-label={copy.nav.search}
              className="grid size-11 place-items-center rounded-lg bg-(--c-surface-2) md:hidden"
            >
              <SearchIcon className="size-5" />
            </Link>
            <a
              href={STORE.phoneHref}
              aria-label={`${copy.common.call} ${STORE.phone}`}
              className="flex items-center gap-2 whitespace-nowrap font-semibold transition-colors hover:text-(--c-accent) max-lg:grid max-lg:size-11 max-lg:place-items-center max-lg:rounded-lg max-lg:bg-(--c-accent) max-lg:text-white"
            >
              <PhoneIcon className="size-5 lg:text-(--c-accent)" />
              <span className="max-lg:hidden">{STORE.phone}</span>
            </a>
            <Suspense fallback={null}>
              <LanguageSwitcher locale={locale} />
            </Suspense>
          </div>
        </nav>
      </header>

      <main className="w-full max-w-full overflow-x-clip">{children}</main>

      {/* Povestea se închide la același perete: mașina ruginită de pe prima pagină pleacă reparată. */}
      <footer className="overflow-hidden">
        <div className="v-blue v-road v-painted">
          <div className="v-side relative z-10 pt-12 md:pt-20">
            <p className="v-display v-h2">{copy.footer.question}</p>
            <p className="mt-3 text-lg md:mt-4 md:text-2xl">{copy.footer.answer}</p>
            <div className="mt-6 flex flex-wrap items-center gap-3 md:mt-9">
              <a href={STORE.phoneHref} className="v-button v-button-white v-press text-xl md:min-h-16 md:px-7 md:text-2xl">
                <PhoneIcon className="size-[0.9em] text-(--c-accent)" />
                {STORE.phone}
              </a>
              <Link
                href={search}
                className="v-press flex min-h-12 items-center rounded-lg px-5 font-semibold shadow-[inset_0_0_0_2px_rgb(255_255_255/0.55)] hover:shadow-[inset_0_0_0_2px_#fff] md:min-h-16 md:px-7 md:text-xl"
              >
                {copy.footer.search}
              </Link>
            </div>
          </div>
          <DriveCar
            vehicle={VEHICLES.find((vehicle) => vehicle.id === "t4")!}
            body="t4-curat"
            className="v-drive-scroll ml-auto mr-[4vw] mt-4 w-[78vw] [--drum:0.55] md:-mt-40 md:w-[46vw] md:max-w-[52rem]"
          />
        </div>
        <div className="v-side flex flex-col gap-2 pb-8 pt-4 text-(--c-muted) md:flex-row md:items-center md:justify-between">
          <p>
            © {new Date().getFullYear()} {COMPANY.legalName}
          </p>
          <p>{COMPANY.address}</p>
          {/* Creditul studioului. Sta doar in layout-ul catalogului, deci nu apare
              in CRM sau pe fluxul de autentificare. */}
          <a href="https://tasta.dev" className="group inline-flex items-center gap-1.5 transition-colors hover:text-(--c-ink)">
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
      </footer>
    </div>
  );
}
