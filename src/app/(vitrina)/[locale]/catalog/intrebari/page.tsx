import type { Metadata } from "next";
import { getFaq } from "@/lib/vitrina/faq";
import { STORE } from "@/lib/store";
import { catalogCopy, localeOf } from "@/lib/vitrina/i18n";
import { plainText } from "@/lib/vitrina/info";
import { pageMetadata } from "@/lib/vitrina/seo";
import { faqNode } from "@/lib/vitrina/structured-data";
import { JsonLd } from "../json-ld";
import { PhoneIcon } from "../phone-icon";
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
  const { info, footer } = catalogCopy(locale);
  const items = await getFaq(locale);

  return (
    <>
      <JsonLd nodes={[faqNode(items.map((item) => ({ ...item, answer: plainText(item.answer) })))]} />
      <TextPage
        locale={locale}
        suffix={suffix}
        title={info.faq}
        aside={
          // Răspunsul care lipsește se dă tot la telefon.
          <div className="max-lg:hidden">
            <p className="v-display v-h3">{footer.question}</p>
            <p className="mt-2 text-(--c-muted)">{footer.answer}</p>
            <a href={STORE.phoneHref} className="v-button v-press mt-5 text-lg">
              <PhoneIcon className="size-[0.9em]" />
              {STORE.phone}
            </a>
          </div>
        }
      >
        <div className="-mt-3 md:-mt-5">
          {items.map(({ question, answer }, index) => (
            <details key={question} open={index === 0} className="v-answer group border-b border-(--c-line-2)!">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-4 text-lg font-semibold leading-snug tracking-[-0.015em] transition-colors group-open:text-(--c-accent) hover:text-(--c-accent) md:py-6 md:text-2xl md:leading-snug [&::-webkit-details-marker]:hidden">
                {question}
                {/* Plusul devine minus când răspunsul e deschis. */}
                <svg aria-hidden viewBox="0 0 24 24" className="size-6 shrink-0 text-(--c-accent)" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <path d="M5 12h14" />
                  <path d="M12 5v14" className="origin-center transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-open:scale-y-0" />
                </svg>
              </summary>
              <p className="max-w-[60ch] text-pretty pb-5 text-lg leading-relaxed md:pb-8">
                <InfoText text={answer} />
              </p>
            </details>
          ))}
        </div>
      </TextPage>
    </>
  );
}
