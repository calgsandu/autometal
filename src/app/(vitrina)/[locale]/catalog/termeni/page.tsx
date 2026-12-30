import type { Metadata } from "next";
import { localeOf } from "@/lib/vitrina/i18n";
import { termsDoc } from "@/lib/vitrina/info";
import { pageMetadata } from "@/lib/vitrina/seo";
import { LegalPage } from "../text-page";

const suffix = "/termeni";

export const revalidate = 3600;

// Se fac la prima vizită, ca în pagina catalogului.
export function generateStaticParams() {
  return [];
}

type Params = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const locale = await localeOf(params);
  const doc = termsDoc(locale);
  return pageMetadata({ locale, suffix, title: `${doc.title} — Autometal`, description: doc.description });
}

export default async function TermsPage({ params }: Params) {
  const locale = await localeOf(params);
  return <LegalPage locale={locale} suffix={suffix} doc={termsDoc(locale)} />;
}
