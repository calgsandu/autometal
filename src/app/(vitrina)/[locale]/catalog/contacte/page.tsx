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
    <>
      <JsonLd nodes={[breadcrumbNode(locale, [{ name: info.contact, suffix }])]} />
      <Place locale={locale} heading="h1" />

      {/* Pe ecranul lat, zidul începe chiar sub hartă. */}
      <section data-firma className="pt-9 lg:pt-0">
        <div className="v-painted v-blue">
          <div className="v-side pb-[calc(var(--floor)+1.8rem)] pt-8 md:pb-[calc(var(--floor)+3rem)] md:pt-12">
            <h2 className="v-display v-h3">{info.company}</h2>
            <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4 md:mt-7 lg:grid-cols-[auto_auto_auto_1fr] lg:gap-x-16">
              {company.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-white/85">{label}</dt>
                  <dd className="font-semibold md:text-xl">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>
    </>
  );
}
