import type { Metadata, Viewport } from "next";
import Form from "next/form";
import { Onest } from "next/font/google";
import Link from "next/link";
import Image from "next/image";
import { Suspense } from "react";
import { preload } from "react-dom";
import { COMPANY } from "@/lib/company";
import { STORE } from "@/lib/store";
import { catalogCopy, catalogHref, localeOf } from "@/lib/vitrina/i18n";
import { pageMetadata } from "@/lib/vitrina/seo";
import { storeNode, websiteNode } from "@/lib/vitrina/structured-data";
import { Closing } from "./closing";
import { DriveCar } from "./drive-car";
import { JsonLd } from "./json-ld";
import { LanguageLink, LanguageSwitcher } from "./language-switcher";
import { PhoneIcon } from "./phone-icon";
import { SearchIcon } from "./search-icon";
import { SoftNav } from "./soft-nav";
import { VEHICLES } from "./vehicles";

/** Litera vitrinei: desenată la Chișinău (Simpals), cu ș, ț și chirilice la ele acasă. */
const onest = Onest({ variable: "--font-onest", subsets: ["latin", "latin-ext", "cyrillic"] });

/**
 * Semnul pozelor sosite (`photo.tsx`), pus din capul paginii: unele poze vin înaintea scripturilor.
 * Cele sosite înainte să se vadă ceva pe ecran sunt acolo de la început, nu mai apar lin.
 */
const PHOTO_WATCH =
  '["load","error"].forEach(e=>document.addEventListener(e,({target:t})=>{if(!t.matches?.(".v-photo"))return;const s=performance.getEntriesByName("first-contentful-paint")[0]?"":"deja";t.decode().catch(()=>{}).then(()=>t.hasAttribute("data-gata")||t.setAttribute("data-gata",s))},!0))';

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
  const search = catalogHref(locale, "/cauta");
  // Peretele și podeaua sunt pe fiecare pagină: fără asta, tencuiala s-ar vedea abia după vopsea.
  for (const surface of ["perete", "podea"]) preload(`/vitrina/${surface}.webp`, { as: "image", fetchPriority: "high" });
  const pages = [
    { name: copy.nav.categories, suffix: "/categorii" },
    { name: copy.info.faq, suffix: "/intrebari" },
    { name: copy.info.contact, suffix: "/contacte" },
    { name: copy.info.privacy, suffix: "/confidentialitate" },
    { name: copy.info.terms, suffix: "/termeni" },
  ];
  const call = (
    <a href={STORE.phoneHref} className="v-button v-button-white v-press text-xl md:min-h-16 md:px-7 md:text-2xl">
      <PhoneIcon className="size-[0.9em] text-(--c-accent)" />
      {STORE.phone}
    </a>
  );
  return (
    <div
      lang={locale}
      className={`vitrina ${onest.variable} flex min-h-dvh flex-col bg-(--c-bg) text-(--c-ink) selection:bg-(--c-accent) selection:text-white`}
    >
      {/* Layoutul rădăcină e comun și gata făcut, deci scrie mereu `lang="ro"`. */}
      {locale === "ru" ? (
        <script dangerouslySetInnerHTML={{ __html: 'document.documentElement.lang="ru"' }} />
      ) : null}
      <script dangerouslySetInnerHTML={{ __html: PHOTO_WATCH }} />
      <JsonLd nodes={[storeNode(locale), websiteNode(locale)]} />
      <a href="#continut" className="v-button fixed left-3 top-3 z-[60] -translate-y-24 focus:translate-y-0">
        {copy.nav.skip}
      </a>
      <Suspense>
        <SoftNav />
      </Suspense>
      <header className="v-top sticky top-0 z-50 bg-white" style={{ viewTransitionName: "antet" }}>
        <nav className="v-side flex h-[4.25rem] items-center gap-3 sm:gap-5">
          <Link href={catalogHref(locale)} className="flex h-11 shrink-0 items-center gap-2.5 lg:mr-4">
            <Image
              src="/vitrina/logo.webp"
              alt=""
              width={48}
              height={32}
              unoptimized
              preload
              fetchPriority="high"
              decoding="sync"
              className="h-7 w-10 shrink-0 object-contain sm:h-8 sm:w-12"
            />
            <span className="v-display whitespace-nowrap text-2xl leading-none">Autometal</span>
          </Link>
          <div className="hidden items-center gap-7 font-medium text-(--c-muted) lg:flex">
            {(
              [
                ["/categorii", copy.nav.categories],
                ["#marci", copy.nav.brands],
                ["#magazin", copy.nav.shop],
              ] as const
            ).map(([suffix, label]) => (
              <Link key={suffix} href={catalogHref(locale, suffix)} className="v-link hover:text-(--c-ink)">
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
            <Suspense fallback={<LanguageLink locale={locale} />}>
              <LanguageSwitcher locale={locale} />
            </Suspense>
          </div>
        </nav>
      </header>

      <main id="continut" className="w-full max-w-full flex-1 overflow-x-clip">
        {children}
      </main>

      {/* Povestea se închide la același perete: mașina ruginită de pe prima pagină pleacă reparată. */}
      <footer className="overflow-hidden">
        <Closing
          home={
            <div className="v-blue v-road v-painted in-[:has([data-capat])]:hidden">
              <div className="v-side relative z-10 pt-12 md:pt-20">
                <p className="v-display v-h2 mb-6 md:mb-9">{copy.footer.question}</p>
                {call}
              </div>
              <DriveCar
                vehicle={VEHICLES.find((vehicle) => vehicle.id === "t4")!}
                body="t4-curat"
                className="v-drive-scroll ml-auto mr-[4vw] mt-4 w-[78vw] [--drum:0.55] md:-mt-40 md:w-[46vw] md:max-w-[52rem]"
              />
            </div>
          }
          inner={
            <div className="v-blue v-painted in-[:has([data-capat])]:hidden">
              <div className="v-side flex flex-wrap items-center gap-x-14 gap-y-5 pb-[calc(var(--floor)+2.2rem)] pt-9 md:justify-between md:pb-[calc(var(--floor)+3.2rem)] md:pt-13">
                <p className="v-display text-3xl leading-tight md:text-[2.75rem]">{copy.footer.question}</p>
                {call}
              </div>
            </div>
          }
        />
        <div className="v-side flex flex-col gap-x-10 gap-y-5 pt-6 font-medium md:flex-row md:justify-between md:pt-9">
          <nav aria-label={copy.footer.pages} className="flex flex-wrap gap-x-7 gap-y-3">
            {pages.map((page) => (
              // Pe ecranul lat, categoriile sunt deja în antet.
              <Link
                key={page.suffix}
                href={catalogHref(locale, page.suffix)}
                className={`v-link hover:text-(--c-accent) ${page.suffix === "/categorii" ? "lg:hidden" : ""}`}
              >
                {page.name}
              </Link>
            ))}
          </nav>
          <ul className="-m-2.5 flex">
            {STORE.social.map(({ id, name, url }) => (
              <li key={id}>
                <a href={url} target="_blank" rel="noopener" aria-label={name} className="grid size-11 place-items-center transition-colors hover:text-(--c-accent)">
                  <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6" fill="currentColor">
                    <path d={SOCIAL_ICONS[id]} />
                  </svg>
                </a>
              </li>
            ))}
          </ul>
        </div>
        <div className="v-side flex flex-col gap-2 pb-8 pt-5 text-(--c-muted) md:flex-row md:items-center md:justify-between md:pt-6">
          <p>
            © {new Date().getFullYear()} {COMPANY.legalName}
          </p>
          {/* Pe pagina de contacte scrie deja, cu un rând mai sus. */}
          <p className="in-[:has([data-firma])]:hidden">{COMPANY.address}</p>
          {/* Creditul studioului. Sta doar in layout-ul catalogului, deci nu apare
              in CRM sau pe fluxul de autentificare. */}
          <a href="https://tasta.dev" className="group inline-flex items-center gap-1.5 transition-colors hover:text-(--c-ink)">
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
      </footer>
    </div>
  );
}
