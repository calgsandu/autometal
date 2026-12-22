import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
  poweredByHeader: false,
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
    return [{ source: "/ru", destination: "/ru/catalog", permanent: true }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Nimeni nu poate pune site-ul (mai ales CRM-ul) într-un cadru străin.
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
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
