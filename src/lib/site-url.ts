/**
 * Adresa publică a site-ului, fără bară la coadă: canonical, hreflang, sitemap,
 * date structurate. Fără `NEXT_PUBLIC_SITE_URL` folosim `URL`, adresa principală
 * pe care o pune Netlify singur, ca paginile să nu ajungă în Google cu „localhost”.
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.URL ||
  "http://localhost:3000"
).replace(/\/+$/, "");

export function absoluteUrl(path: string) {
  return new URL(path, `${SITE_URL}/`).toString();
}
