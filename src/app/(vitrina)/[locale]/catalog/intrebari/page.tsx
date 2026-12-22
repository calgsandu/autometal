import type { Metadata } from "next";
import { getFaq } from "@/lib/vitrina/faq";
import { catalogCopy, localeOf } from "@/lib/vitrina/i18n";
import { plainText } from "@/lib/vitrina/info";
import { pageMetadata } from "@/lib/vitrina/seo";
import { faqNode } from "@/lib/vitrina/structured-data";
import { JsonLd } from "../json-ld";
import { InfoText, TextPage } from "../text-page";

const suffix = "/intrebari";

export const revalidate = 3600;

// Se fac la prima vizită, ca în pagina catalogului.
export function generateStaticParams() {
  return [];
}

type Params = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const locale = await localeOf(params);
  const { info } = catalogCopy(locale);
  return pageMetadata({ locale, suffix, title: `${info.faq} — Autometal`, description: info.faqDescription });
}

export default async function FaqPage({ params }: Params) {
  const locale = await localeOf(params);
  const { info } = catalogCopy(locale);
  const items = await getFaq(locale);

  return (
    <>
      <JsonLd nodes={[faqNode(items.map((item) => ({ ...item, answer: plainText(item.answer) })))]} />
      <TextPage locale={locale} suffix={suffix} title={info.faq}>
        <div className="divide-y divide-(--c-line) border-y border-(--c-line)">
          {items.map(({ question, answer }, index) => (
            <details key={question} open={index === 0} className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-4 text-lg font-semibold leading-snug transition-colors hover:text-(--c-accent) md:py-5 md:text-xl [&::-webkit-details-marker]:hidden">
                {question}
                <svg
                  aria-hidden
                  viewBox="0 0 24 24"
                  className="size-6 shrink-0 text-(--c-muted) transition-transform group-open:rotate-180"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </summary>
              <p className="pb-5 text-lg leading-relaxed md:pb-7">
                <InfoText text={answer} />
              </p>
            </details>
          ))}
        </div>
      </TextPage>
    </>
  );
}
