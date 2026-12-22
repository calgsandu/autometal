import type { Metadata } from "next";
import { getFaq } from "@/lib/vitrina/faq";
import { catalogCopy } from "@/lib/vitrina/i18n";
import { plainText } from "@/lib/vitrina/info";
import { getRequestCatalogLocale } from "@/lib/vitrina/request-locale";
import { pageMetadata } from "@/lib/vitrina/seo";
import { faqNode } from "@/lib/vitrina/structured-data";
import { InfoSections, PageHead } from "../info-page";
import { JsonLd } from "../json-ld";

const suffix = "/intrebari";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestCatalogLocale();
  const { info } = catalogCopy(locale);
  return pageMetadata({ locale, suffix, title: `${info.faq} — Autometal`, description: info.faqDescription });
}

export default async function FaqPage() {
  const locale = await getRequestCatalogLocale();
  const { info } = catalogCopy(locale);
  const items = await getFaq(locale);

  return (
    <>
      <JsonLd nodes={[faqNode(items.map((item) => ({ ...item, answer: plainText(item.answer) })))]} />
      <PageHead locale={locale} crumbs={[{ name: info.faq, suffix }]} title={info.faq} lead={info.faqLead} />
      <InfoSections sections={items.map(({ question, answer }) => ({ title: question, body: [answer] }))} />
    </>
  );
}
