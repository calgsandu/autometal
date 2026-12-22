import type { Metadata } from "next";
import { COMPANY } from "@/lib/company";
import { STORE } from "@/lib/store";
import { catalogCopy } from "@/lib/vitrina/i18n";
import { getRequestCatalogLocale } from "@/lib/vitrina/request-locale";
import { pageMetadata } from "@/lib/vitrina/seo";
import { PageHead } from "../info-page";
import { Place } from "../place";

const suffix = "/contacte";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestCatalogLocale();
  const { info } = catalogCopy(locale);
  return pageMetadata({ locale, suffix, title: `${info.contact} — Autometal`, description: info.contactDescription });
}

export default async function ContactPage() {
  const locale = await getRequestCatalogLocale();
  const { info } = catalogCopy(locale);
  const company = [
    [info.legalName, COMPANY.legalName],
    ["IDNO", COMPANY.idno],
    [info.vat, COMPANY.vatCode],
    [info.legalAddress, COMPANY.address],
  ];

  return (
    <>
      <PageHead locale={locale} crumbs={[{ name: info.contact, suffix }]} title={info.contact} lead={info.contactLead}>
        <a
          href={STORE.phoneHref}
          className="v-display mt-6 inline-block whitespace-nowrap rounded-lg bg-(--c-accent) px-5 py-3.5 text-2xl leading-none text-white transition-colors hover:bg-(--c-accent-hover) md:mt-8 md:px-6 md:py-4 md:text-4xl"
        >
          {STORE.phone}
        </a>
        {STORE.email ? (
          <p className="mt-5 text-lg md:text-xl">
            <a href={`mailto:${STORE.email}`} className="font-semibold underline underline-offset-4">
              {STORE.email}
            </a>
          </p>
        ) : null}
        {STORE.hours.length > 0 ? (
          <dl className="mt-6 max-w-md">
            <dt className="font-semibold">{info.hours}</dt>
            {STORE.hours.map((row) => (
              <dd key={row.label.ro} className="mt-1 flex justify-between gap-6 text-lg">
                <span>{row.label[locale]}</span>
                <span className="tabular-nums">
                  {row.opens} – {row.closes}
                </span>
              </dd>
            ))}
          </dl>
        ) : null}
      </PageHead>

      <Place locale={locale} />

      <section className="mx-auto max-w-7xl px-5 py-11 sm:px-8 md:py-24">
        <h2 className="v-display text-3xl leading-none md:text-5xl">{info.company}</h2>
        <dl className="mt-5 max-w-3xl divide-y divide-(--c-line) border-y border-(--c-line) md:mt-8">
          {company.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-6 py-2.5 md:py-3.5">
              <dt className="shrink-0 text-(--c-muted)">{label}</dt>
              <dd className="text-right font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}
