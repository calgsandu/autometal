import type { Metadata } from "next";
import { COMPANY } from "@/lib/company";
import { catalogCopy, localeOf } from "@/lib/vitrina/i18n";
import { pageMetadata } from "@/lib/vitrina/seo";
import { breadcrumbNode } from "@/lib/vitrina/structured-data";
import { JsonLd } from "../json-ld";
import { Place } from "../place";

const suffix = "/contacte";

export const revalidate = 3600;

// Se fac la prima vizită, ca în pagina catalogului.
export function generateStaticParams() {
  return [];
}

type Params = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const locale = await localeOf(params);
  const { info } = catalogCopy(locale);
  return pageMetadata({ locale, suffix, title: `${info.contact} — Autometal`, description: info.contactDescription });
}

export default async function ContactPage({ params }: Params) {
  const locale = await localeOf(params);
  const { info } = catalogCopy(locale);
  const company = [
    [info.legalName, COMPANY.legalName],
    ["IDNO", COMPANY.idno],
    [info.vat, COMPANY.vatCode],
    [info.legalAddress, COMPANY.address],
  ];

  return (
    <div data-paper className="bg-white pt-16">
      <JsonLd nodes={[breadcrumbNode(locale, [{ name: info.contact, suffix }])]} />
      <Place locale={locale} heading="h1" />

      <section className="mx-auto max-w-7xl px-5 pb-12 pt-10 sm:px-8 md:py-20">
        <h2 className="v-display text-2xl leading-none md:text-4xl">{info.company}</h2>
        <dl className="mt-5 grid gap-x-8 gap-y-4 sm:grid-cols-2 md:mt-8 lg:grid-cols-4">
          {company.map(([label, value]) => (
            <div key={label}>
              <dt className="text-(--c-muted)">{label}</dt>
              <dd className="font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
