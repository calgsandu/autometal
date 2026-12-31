import type { NextConfig } from "next";
import { companyBank } from "./src/lib/company-bank";

// Fără contul bancar, conturile de plată nu s-ar mai face: publicarea se oprește aici,
// iar pe site rămâne versiunea dinainte.
if (process.env.CONTEXT === "production") companyBank();

/**
 * `'unsafe-inline'` la scripturi rămâne: paginile vitrinei sunt statice, iar un nonce
 * le-ar face dinamice. `wasm-unsafe-eval` e pentru scoaterea fundalului din poze.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:${
    process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""
  }`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self' data: blob:",
  "worker-src 'self' blob:",
  "frame-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactCompiler: true,
  experimental: {
    // Editarea Inventarului #1 (955 linii) trimite ~830 KB; limita implicită de
    // 1 MB l-ar fi blocat pe la ~1.150 de linii. Vercel acceptă până la 4,5 MB.
    serverActions: { bodySizeLimit: "4mb" },
  },
  // Limba stă în cale (`[locale]`), ca paginile vitrinei să poată fi ținute gata făcute.
  async rewrites() {
    return [{ source: "/catalog/:path*", destination: "/ro/catalog/:path*" }];
  },
  async redirects() {
    // „/ru” scris de mână: catalogul în rusă, nu pagina de autentificare.
    return [
      { source: "/ru", destination: "/ru/catalog", permanent: true },
      // Transit e împărțit pe generații: adresa veche nu poate ști care e a clientului,
      // deci duce unde le vede pe toate, iar cea cu categorie la Ford-urile care o au.
      ...["", "/ru"].flatMap((locale) => [
        { source: `${locale}/catalog/ford/transit`, destination: `${locale}/catalog/ford`, permanent: true },
        {
          source: `${locale}/catalog/ford/transit/:tip`,
          destination: `${locale}/catalog/categorii/:tip/ford`,
          permanent: true,
        },
      ]),
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        ],
      },
      {
        source: "/api/:path*",
        headers: [
          { key: "Cache-Control", value: "private, no-store" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
      {
        source: "/ru/catalog/:path*",
        headers: [{ key: "Content-Language", value: "ru" }],
      },
      {
        source: "/crm/:path*",
        headers: [
          {
            key: "X-Robots-Tag",
            value: "noindex, nofollow, noarchive, nosnippet",
          },
        ],
      },
    ];
  },
  // Fonturile PDF sunt citite cu fs la runtime; include-le în output tracing.
  outputFileTracingIncludes: {
    "/api/export/**": ["./src/assets/fonts/*.ttf"],
  },
};

export default nextConfig;
