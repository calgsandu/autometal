import type { Metadata } from "next";
import { catalogCopy, localeOf } from "@/lib/vitrina/i18n";
import { NotFoundScreen } from "./not-found-screen";

/** Titlul propriu; fără el, 404-ul ar moșteni titlul și adresa canonică ale primei pagini. */
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { title, message } = catalogCopy(await localeOf(params)).notFound;
  return { title: `${title} — Autometal`, description: message, alternates: {} };
}

export default function CatalogNotFound() {
  return <NotFoundScreen />;
}
