import type { Metadata } from "next";
import { IBM_Plex_Sans, Manrope, Roboto_Mono } from "next/font/google";
import { Toaster } from "@/app/components/action-toast";
import { SITE_URL } from "@/lib/site-url";
import "./globals.css";

// CRM-ul și intrarea în cont: o singură familie, cu lățime variabilă. Titlurile sunt
// varianta îngustă (`.v-display`); are și chirilice. Vitrina are litera ei, în layout-ul
// ei, deci asta nu se mai descarcă din start pe telefonul clientului.
const plexFont = IBM_Plex_Sans({
  variable: "--font-plex",
  subsets: ["latin", "latin-ext", "cyrillic"],
  axes: ["wdth"],
  preload: false,
});

// Doar pe paginile din afara lor și de rezervă, deci nu se descarcă din start.
const appFont = Manrope({
  variable: "--font-app",
  subsets: ["latin", "latin-ext", "cyrillic"],
  preload: false,
});

// Self-hostat: stickerele folosesc mono, iar un mono de sistem are alte lățimi
// de caracter pe fiecare OS/browser → text tăiat altfel la print.
const monoFont = Roboto_Mono({
  variable: "--font-app-mono",
  subsets: ["latin", "latin-ext", "cyrillic"],
  preload: false,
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

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Fără `headers()` sau `cookies()` aici: ar face dinamică fiecare pagină a vitrinei.
  return (
    <html
      lang="ro"
      suppressHydrationWarning
      className={`${plexFont.variable} ${appFont.variable} ${monoFont.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-(--c-bg) text-(--c-ink)">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
