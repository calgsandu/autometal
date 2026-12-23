import type { Metadata, Viewport } from "next";
import Link from "next/link";
import Image from "next/image";
import { Suspense } from "react";
import { IBM_Plex_Sans } from "next/font/google";
import { COMPANY } from "@/lib/company";
import { STORE } from "@/lib/store";
import { catalogCopy, catalogHref, localeOf } from "@/lib/vitrina/i18n";
import { pageMetadata } from "@/lib/vitrina/seo";
import { storeNode, websiteNode } from "@/lib/vitrina/structured-data";
import { JsonLd } from "./json-ld";
import { CatalogOnly } from "./catalog-only";
import { LanguageSwitcher } from "./language-switcher";

// O singură familie, cu lățime variabilă: titlurile sunt varianta îngustă (`.v-display`).
// Are și chirilice, deci rusa arată la fel ca româna.
const font = IBM_Plex_Sans({
  variable: "--font-vitrina",
  subsets: ["latin", "latin-ext", "cyrillic"],
  axes: ["wdth"],
});

const SOCIAL_ICONS = {
  tiktok: "M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z",
  facebook: "M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z",
};

export const viewport: Viewport = { themeColor: "#ffffff" };

type Params = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const locale = await localeOf(params);
  const { title, description } = catalogCopy(locale).metadata;
  return pageMetadata({ locale, title, description });
}

export default async function VitrinaLayout({
  children,
  params,
}: Readonly<{ children: React.ReactNode }> & Params) {
  const locale = await localeOf(params);
  const copy = catalogCopy(locale);
  const pages = [
    { name: copy.nav.categories, suffix: "/categorii" },
    { name: copy.info.faq, suffix: "/intrebari" },
    { name: copy.info.contact, suffix: "/contacte" },
    { name: copy.info.privacy, suffix: "/confidentialitate" },
    { name: copy.info.terms, suffix: "/termeni" },
  ];
  return (
    <div
      lang={locale}
      className={`vitrina ${font.variable} flex min-h-dvh flex-col bg-(--c-bg) text-(--c-ink) selection:bg-(--c-accent) selection:text-white`}
    >
      {/* Layoutul rădăcină e comun și gata făcut, deci scrie mereu `lang="ro"`. */}
      {locale === "ru" ? (
        <script dangerouslySetInnerHTML={{ __html: 'document.documentElement.lang="ru"' }} />
      ) : null}
      <JsonLd nodes={[storeNode(locale), websiteNode(locale)]} />
      <a
        href="#continut"
        className="fixed left-3 top-3 z-[60] -translate-y-24 rounded-lg bg-(--c-accent) px-5 py-3 font-semibold text-white focus:translate-y-0"
      >
        {copy.nav.skip}
      </a>
      <header className="fixed inset-x-0 top-0 z-50 bg-white">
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
              className="transition-colors hover:text-(--c-ink)"
            >
              {copy.nav.brands}
            </Link>
            <Link
              href={catalogHref(locale, "#categorii")}
              className="transition-colors hover:text-(--c-ink)"
            >
              {copy.nav.categories}
            </Link>
            <Link
              href={catalogHref(locale, "#magazin")}
              className="transition-colors hover:text-(--c-ink)"
            >
              {copy.nav.shop}
            </Link>
          </div>
          <div className="flex items-center gap-3 sm:gap-4">
            <a
              href={STORE.phoneHref}
              aria-label={`${copy.common.call} ${STORE.phone}`}
              className="grid size-10 place-items-center whitespace-nowrap font-semibold transition-colors hover:text-(--c-accent) lg:block lg:size-auto"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6 lg:hidden" fill="currentColor">
                <path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.58 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1.02z" />
              </svg>
              <span className="hidden lg:inline">{STORE.phone}</span>
            </a>
            <Suspense fallback={null}>
              <LanguageSwitcher locale={locale} />
            </Suspense>
            <Link
              href={catalogHref(locale, "/cauta")}
              className="whitespace-nowrap rounded-lg bg-(--c-accent) px-4 py-2.5 text-base font-semibold text-white transition-colors hover:bg-(--c-accent-hover)"
            >
              {copy.nav.search}
            </Link>
          </div>
        </nav>
      </header>

      <main id="continut" className="w-full max-w-full flex-1 overflow-x-clip has-[[data-paper]]:bg-white">
        {children}
      </main>

      <footer className="v-blue bg-(--c-deep) text-white">
        <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
          <CatalogOnly>
            <div className="mb-7 border-b border-white/25 pb-10 pt-4 md:mb-8 md:pb-24 md:pt-16">
              <p className="v-display text-[clamp(2.2rem,5.6vw,4.75rem)] leading-none">{copy.footer.question}</p>
              <p className="mt-3 text-lg text-white/85 md:mt-4 md:text-2xl">{copy.footer.answer}</p>
              <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-4">
                <a
                  href={STORE.phoneHref}
                  className="v-display whitespace-nowrap rounded-lg bg-white px-5 py-3.5 text-2xl leading-none text-(--c-deep) transition-colors hover:bg-[#dbe3f5] md:px-6 md:py-4 md:text-4xl"
                >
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
          </CatalogOnly>
          <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between md:gap-10">
            <nav aria-label={copy.footer.pages} className="-my-1.5 flex flex-wrap gap-x-7 font-medium">
              {pages.map((page) => (
                <Link
                  key={page.suffix}
                  href={catalogHref(locale, page.suffix)}
                  className="py-1.5 text-white/90 transition-colors hover:text-white hover:underline hover:underline-offset-4"
                >
                  {page.name}
                </Link>
              ))}
            </nav>
            <ul className="-my-1.5 flex flex-wrap gap-x-7 font-medium">
              {STORE.social.map(({ id, name, url }) => (
                <li key={id}>
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener"
                    className="inline-flex items-center gap-2 py-1.5 text-white/90 transition-colors hover:text-white hover:underline hover:underline-offset-4"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 shrink-0" fill="currentColor">
                      <path d={SOCIAL_ICONS[id]} />
                    </svg>
                    {name}
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-6 flex flex-col gap-2 text-base text-white/80 md:flex-row md:items-center md:justify-between">
            <p>
              © {new Date().getFullYear()} {COMPANY.legalName}
            </p>
            {/* Creditul studioului. Sta doar in layout-ul catalogului, deci nu apare
                in CRM sau pe fluxul de autentificare. */}
            <a
              href="https://tasta.dev"
              className="group inline-flex items-center gap-1.5 transition-colors hover:text-white"
            >
              <span>{copy.footer.credit}</span>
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
