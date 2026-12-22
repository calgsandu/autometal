import type { ReactNode } from "react";
import Link from "next/link";
import { catalogCopy, type CatalogLocale } from "@/lib/vitrina/i18n";
import { UPDATED, type InfoDoc } from "@/lib/vitrina/info";
import { Trail } from "./trail";

/** Paginile de citit: titlul în stânga, textul în dreapta, pe alb până la subsol (`data-paper`). */
export function TextPage({
  locale,
  suffix,
  title,
  note,
  children,
}: {
  locale: CatalogLocale;
  suffix: string;
  title: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <div data-paper className="bg-white">
      <div className="mx-auto grid max-w-7xl gap-x-16 gap-y-7 px-5 pb-14 pt-22 sm:px-8 md:gap-y-12 md:pb-32 md:pt-36 lg:grid-cols-[1fr_1.7fr]">
        <div className="self-start lg:sticky lg:top-36">
          <Trail locale={locale} crumbs={[{ name: title, suffix }]} />
          <h1 className="v-display text-balance text-[clamp(2.1rem,4vw,3.5rem)] leading-none">{title}</h1>
          {note ? <p className="mt-3 text-(--c-muted) md:mt-4">{note}</p> : null}
        </div>
        <div className="max-w-[44rem]">{children}</div>
      </div>
    </div>
  );
}

/** Un text legal întreg, cu data ultimei schimbări. */
export function LegalPage({ locale, suffix, doc }: { locale: CatalogLocale; suffix: string; doc: InfoDoc }) {
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" }).format(new Date(UPDATED));
  return (
    <TextPage locale={locale} suffix={suffix} title={doc.title} note={catalogCopy(locale).info.updated(date)}>
      <p className="text-pretty text-xl leading-snug md:text-2xl">{doc.lead}</p>
      {doc.sections.map(({ title, body }) => (
        <section key={title} className="mt-9 space-y-3 text-lg leading-relaxed md:mt-12">
          <h2 className="v-display text-2xl leading-tight md:text-[1.75rem]">{title}</h2>
          {body.map((block, index) =>
            Array.isArray(block) ? (
              <ul key={index} className="list-disc space-y-1.5 pl-5 marker:text-(--c-faint)">
                {block.map((item) => (
                  <li key={item}>
                    <InfoText text={item} />
                  </li>
                ))}
              </ul>
            ) : (
              <p key={index}>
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
  "whitespace-nowrap font-semibold underline decoration-(--c-line-strong) decoration-2 underline-offset-4 transition-colors hover:decoration-(--c-accent)";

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
