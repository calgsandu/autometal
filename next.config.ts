import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
  poweredByHeader: false,
  experimental: {
    // Editarea Inventarului #1 (955 linii) trimite ~830 KB; limita implicită de
    // 1 MB l-ar fi blocat pe la ~1.150 de linii. Vercel acceptă până la 4,5 MB.
    serverActions: { bodySizeLimit: "4mb" },
    // Mașina sau piesa apăsată în listă „merge” la locul ei de pe pagina nouă.
    viewTransition: true,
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
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
          },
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
