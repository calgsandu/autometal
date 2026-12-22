import { jsonLd } from "@/lib/vitrina/structured-data";

/** Datele structurate ale paginii, pentru Google și asistenții AI. */
export function JsonLd({ nodes }: { nodes: Parameters<typeof jsonLd>[0] }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(nodes) }} />;
}
