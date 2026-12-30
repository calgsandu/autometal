import type { ReactNode } from "react";
import Link from "next/link";
import { catalogCopy, type CatalogLocale } from "@/lib/vitrina/i18n";
import { UPDATED, type InfoDoc } from "@/lib/vitrina/info";
import { slugify } from "@/lib/vitrina/slug";
import { Trail } from "./trail";

/** Paginile de citit: titlul scris pe perete, textul dedesubt, la nevoie cu cuprinsul lângă el. */
export function TextPage({
  locale,
  suffix,
  title,
  note,
  aside,
  children,
}: {
  locale: CatalogLocale;
  suffix: string;
  title: string;
  note?: string;
  /** Coloana din stânga, care rămâne pe ecran cât citești. */
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      <Trail locale={locale} crumbs={[{ name: title, suffix }]} />
      <div className="pt-4 md:pt-8">
        <header className="v-painted v-wall-fresh v-blue [--floor:1.4rem] md:[--floor:2.2rem]">
          <div className="v-side pb-[calc(var(--floor)+1.5rem)] pt-9 md:pb-[calc(var(--floor)+2.6rem)] md:pt-20">
            <h1 className="v-display v-h2">{title}</h1>
            {note ? <p className="mt-2 text-white/90 md:mt-3 md:text-lg">{note}</p> : null}
          </div>
        </header>
      </div>
      <div className={`v-side grid gap-x-16 pb-14 pt-6 md:pb-32 md:pt-14 ${aside ? "lg:grid-cols-[17rem_minmax(0,46rem)]" : ""}`}>
        {aside ? <div className="self-start lg:sticky lg:top-28">{aside}</div> : null}
        <div className="min-w-0">{children}</div>
      </div>
    </>
  );
}

/** Un text legal întreg, cu data ultimei schimbări și cuprinsul lui. */
export function LegalPage({ locale, suffix, doc }: { locale: CatalogLocale; suffix: string; doc: InfoDoc }) {
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" }).format(new Date(UPDATED));
  return (
    <TextPage
      locale={locale}
      suffix={suffix}
      title={doc.title}
      note={catalogCopy(locale).info.updated(date)}
      aside={
        <nav aria-label={doc.title} className="max-lg:hidden">
          <ul>
            {doc.sections.map(({ title }) => (
              <li key={title}>
                <a href={`#${slugify(title)}`} className="block py-2 font-medium leading-snug text-(--c-muted) transition-colors hover:text-(--c-accent)">
                  {title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      }
    >
      <p className="text-pretty text-xl leading-snug md:text-2xl md:leading-snug">{doc.lead}</p>
      {doc.sections.map(({ title, body }) => (
        <section key={title} id={slugify(title)} className="mt-9 scroll-mt-24 space-y-3 text-lg leading-relaxed md:mt-12 md:scroll-mt-28">
          <h2 className="v-display v-h3">{title}</h2>
          {body.map((block, index) =>
            Array.isArray(block) ? (
              <ul key={index} className="list-disc space-y-1.5 pl-5 marker:text-(--c-accent)">
                {block.map((item) => (
                  <li key={item}>
                    <InfoText text={item} />
                  </li>
                ))}
              </ul>
            ) : (
              <p key={index} className="text-pretty">
                <InfoText text={block} />
              </p>
            ),
          )}
        </section>
      ))}
    </TextPage>
  );
}

const LINK =
  "font-semibold underline decoration-(--c-line-strong) decoration-2 underline-offset-4 transition-colors hover:text-(--c-accent) hover:decoration-(--c-accent)";

/** Textul cu linkurile scrise `[text](adresă)`. */
export function InfoText({ text }: { text: string }) {
  return text.split(/(\[[^\]]+\]\([^)]+\))/).map((piece, index) => {
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(piece);
    if (!link) return piece;
    const [, label, href] = link;
    return href.startsWith("/") ? (
      <Link key={index} href={href} className={LINK}>
        {label}
      </Link>
    ) : (
      <a key={index} href={href} className={LINK}>
        {label}
      </a>
    );
  });
}
