import type { Metadata } from "next";
import { termsDoc } from "@/lib/vitrina/info";
import { getRequestCatalogLocale } from "@/lib/vitrina/request-locale";
import { pageMetadata } from "@/lib/vitrina/seo";
import { LegalPage } from "../legal-page";

const suffix = "/termeni";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestCatalogLocale();
  const doc = termsDoc(locale);
  return pageMetadata({ locale, suffix, title: `${doc.title} — Autometal`, description: doc.description });
}

export default async function TermsPage() {
  const locale = await getRequestCatalogLocale();
  return <LegalPage locale={locale} suffix={suffix} doc={termsDoc(locale)} />;
}
