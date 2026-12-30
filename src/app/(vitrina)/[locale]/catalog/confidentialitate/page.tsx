import type { Metadata } from "next";
import { localeOf } from "@/lib/vitrina/i18n";
import { privacyDoc } from "@/lib/vitrina/info";
import { pageMetadata } from "@/lib/vitrina/seo";
import { LegalPage } from "../text-page";

const suffix = "/confidentialitate";

export const revalidate = 3600;

// Se fac la prima vizită, ca în pagina catalogului.
export function generateStaticParams() {
  return [];
}

type Params = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const locale = await localeOf(params);
  const doc = privacyDoc(locale);
  return pageMetadata({ locale, suffix, title: `${doc.title} — Autometal`, description: doc.description });
}

export default async function PrivacyPage({ params }: Params) {
  const locale = await localeOf(params);
  return <LegalPage locale={locale} suffix={suffix} doc={privacyDoc(locale)} />;
}
