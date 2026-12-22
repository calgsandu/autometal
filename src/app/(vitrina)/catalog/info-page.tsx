import Link from "next/link";
import type { ReactNode } from "react";
import type { CatalogLocale } from "@/lib/vitrina/i18n";
import type { InfoSection } from "@/lib/vitrina/info";
import type { Crumb } from "@/lib/vitrina/structured-data";
import { Trail } from "./trail";

/** Capul paginilor simple: contacte, întrebări, texte legale, categorii. */
export function PageHead({
  locale,
  crumbs,
  title,
  lead,
  note,
  children,
}: {
  locale: CatalogLocale;
  crumbs: Crumb[];
  title: string;
  lead?: string;
  /** Rândul mic de sub titlu, ex. data actualizării. */
  note?: string;
  children?: ReactNode;
}) {
  return (
    <section className="bg-white">
      <div className="mx-auto max-w-7xl px-5 pb-8 pt-20 sm:px-8 md:pb-14 md:pt-32">
        <Trail locale={locale} crumbs={crumbs} />
        <h1 className="v-display mt-3 text-[clamp(2.2rem,5.6vw,4.75rem)] leading-none">{title}</h1>
        {lead ? <p className="mt-3 max-w-3xl text-pretty text-lg leading-snug md:mt-5 md:text-2xl">{lead}</p> : null}
        {note ? <p className="mt-3 text-(--c-muted) md:mt-4">{note}</p> : null}
        {children}
      </div>
    </section>
  );
}

/** Titlu în stânga, text în dreapta; pe telefon, unul sub altul. */
export function InfoSections({ sections }: { sections: InfoSection[] }) {
  return (
    <div className="mx-auto max-w-7xl px-5 pb-14 pt-2 sm:px-8 md:pb-28 md:pt-8">
      {sections.map(({ title, body }) => (
        <section
          key={title}
          className="grid gap-x-14 gap-y-3 border-b border-(--c-line) py-7 last:border-b-0 md:py-10 lg:grid-cols-[22rem_1fr]"
        >
          <h2 className="v-display text-2xl leading-[1.05] md:text-3xl">{title}</h2>
          <div className="max-w-[44rem] space-y-3 text-lg leading-relaxed">
            {body.map((block, index) =>
              Array.isArray(block) ? (
                <ul key={index} className="list-disc space-y-2 pl-5 marker:text-(--c-faint)">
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
          </div>
        </section>
      ))}
    </div>
  );
}

const LINK =
  "whitespace-nowrap font-semibold underline decoration-(--c-line-strong) decoration-2 underline-offset-4 transition-colors hover:decoration-(--c-accent)";

/** Textul cu linkurile scrise `[text](adresă)`. */
function InfoText({ text }: { text: string }) {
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
