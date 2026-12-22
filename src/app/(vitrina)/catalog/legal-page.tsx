import { catalogCopy, type CatalogLocale } from "@/lib/vitrina/i18n";
import { UPDATED, type InfoDoc } from "@/lib/vitrina/info";
import { InfoSections, PageHead } from "./info-page";

/** Un text legal întreg, cu data ultimei schimbări. */
export function LegalPage({ locale, suffix, doc }: { locale: CatalogLocale; suffix: string; doc: InfoDoc }) {
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" }).format(new Date(UPDATED));
  return (
    <>
      <PageHead
        locale={locale}
        crumbs={[{ name: doc.title, suffix }]}
        title={doc.title}
        lead={doc.lead}
        note={catalogCopy(locale).info.updated(date)}
      />
      <InfoSections sections={doc.sections} />
    </>
  );
}
