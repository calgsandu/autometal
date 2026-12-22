import type { Metadata } from "next";
import { Manrope, Outfit, Roboto_Mono } from "next/font/google";
import { Toaster } from "@/app/components/action-toast";
import { SITE_URL } from "@/lib/site-url";
import { getRequestCatalogLocale } from "@/lib/vitrina/request-locale";
import "./globals.css";

// Fără `preload`: layoutul ăsta e și deasupra vitrinei, care are fontul ei. Altfel
// fiecare client ar descărca degeaba și fonturile CRM-ului.
const appFont = Manrope({
  preload: false,
  variable: "--font-app",
  subsets: ["latin", "latin-ext", "cyrillic"],
});

// CRM-ul: Outfit, geometric, cu cifre mari și aerisite (vezi `.crm-main` în
// globals.css). Vitrina, care are și varianta în rusă, rămâne pe Manrope.
const crmFont = Outfit({
  preload: false,
  variable: "--font-crm",
  subsets: ["latin", "latin-ext"],
});

// Self-hostat: stickerele folosesc mono, iar un mono de sistem are alte lățimi
// de caracter pe fiecare OS/browser → text tăiat altfel la print.
const monoFont = Roboto_Mono({
  preload: false,
  variable: "--font-app-mono",
  subsets: ["latin", "latin-ext", "cyrillic"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Autometal",
  description: "Piese de caroserie auto în Chișinău.",
  // Codul din Google Search Console, metoda „etichetă HTML”.
  ...(process.env.GOOGLE_SITE_VERIFICATION
    ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } }
    : {}),
  // Cardul pentru WhatsApp/Facebook/Telegram; imaginea vine din
  // `opengraph-image.tsx`, iar iconițele din icon.png / apple-icon.png.
  openGraph: {
    type: "website",
    siteName: "Autometal",
    locale: "ro_MD",
    alternateLocale: ["ru_MD"],
  },
  twitter: { card: "summary_large_image" },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getRequestCatalogLocale();

  return (
    <html
      lang={locale}
      suppressHydrationWarning
      className={`${appFont.variable} ${crmFont.variable} ${monoFont.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-(--c-bg) text-(--c-ink)">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
