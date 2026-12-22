import type { Metadata } from "next";
import { privacyDoc } from "@/lib/vitrina/info";
import { getRequestCatalogLocale } from "@/lib/vitrina/request-locale";
import { pageMetadata } from "@/lib/vitrina/seo";
import { LegalPage } from "../legal-page";

const suffix = "/confidentialitate";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestCatalogLocale();
  const doc = privacyDoc(locale);
  return pageMetadata({ locale, suffix, title: `${doc.title} — Autometal`, description: doc.description });
}

export default async function PrivacyPage() {
  const locale = await getRequestCatalogLocale();
  return <LegalPage locale={locale} suffix={suffix} doc={privacyDoc(locale)} />;
}
