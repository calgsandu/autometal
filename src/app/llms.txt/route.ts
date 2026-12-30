import { COMPANY } from "@/lib/company";
import { STORE } from "@/lib/store";
import { absoluteUrl } from "@/lib/site-url";
import { getFaq } from "@/lib/vitrina/faq";
import { catalogCopy, catalogHref } from "@/lib/vitrina/i18n";
import { plainText } from "@/lib/vitrina/info";
import { typeTitle } from "@/lib/vitrina/phrases";
import { getShowroomData } from "@/lib/vitrina/queries";
import { TYPE_INDEX_FROM } from "@/lib/vitrina/seo";

export const revalidate = 3600;

/** Rezumatul site-ului pentru asistenții AI (llmstxt.org), din aceleași date ca paginile. */
export async function GET() {
  const copy = catalogCopy("ro");
  const [{ brands, types }, faq] = await Promise.all([getShowroomData("ro"), getFaq("ro")]);
  const link = (name: string, suffix: string, note?: string) =>
    `- [${name}](${absoluteUrl(catalogHref("ro", suffix))})${note ? `: ${note}` : ""}`;

  const text = [
    "# Autometal",
    `> ${copy.metadata.description}`,
    [
      `- Magazin: ${copy.shop.address}, ${copy.shop.city}, Moldova. ${copy.shop.place} ${copy.shop.parkingNote}`,
      `- Telefon: ${STORE.phone} (+${STORE.phoneHref.replace(/\D/g, "")})`,
      ...(STORE.email ? [`- E-mail: ${STORE.email}`] : []),
      ...STORE.hours.map((row) => `- Program, ${row.label.ro}: ${row.opens}–${row.closes}`),
      ...STORE.social.map(({ name, url }) => `- ${name}: ${url}`),
      `- Firma: ${COMPANY.legalName}, IDNO ${COMPANY.idno}`,
      `- Limbi: română (${absoluteUrl(catalogHref("ro"))}) și rusă (${absoluteUrl(catalogHref("ru"))})`,
    ].join("\n"),
    `## ${copy.nav.brands}`,
    brands.map((brand) => link(brand.name, `/${brand.slug}`, copy.common.parts(brand.productCount))).join("\n"),
    `## ${copy.nav.categories}`,
    types
      .filter((type) => type.count >= TYPE_INDEX_FROM)
      .map((type) => link(typeTitle("ro", type), `/categorii/${type.slug}`, copy.common.parts(type.count)))
      .join("\n"),
    `## ${copy.info.faq}`,
    ...faq.map(({ question, answer }) => `### ${question}\n\n${plainText(answer)}`),
    `## ${copy.footer.pages}`,
    [
      link(copy.info.contact, "/contacte"),
      link(copy.info.faq, "/intrebari"),
      link(copy.info.privacy, "/confidentialitate"),
      link(copy.info.terms, "/termeni"),
      `- [Sitemap](${absoluteUrl("/sitemap.xml")})`,
    ].join("\n"),
  ].join("\n\n");

  return new Response(`${text.replace(/\u00a0/g, " ")}\n`, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
