"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * „Nu găsești piesa?” închide paginile catalogului: pe prima, cu mașina care pleacă reparată;
 * pe celelalte, o bandă scurtă. Lipsește unde telefonul e deja în pagină (piesa, contactele,
 * întrebările) și sub textele legale.
 * Pe server adresa are și limba în față, deci se compară doar sfârșitul ei.
 */
export function Closing({ home, inner }: { home: ReactNode; inner: ReactNode }) {
  const path = usePathname();
  if (/\/(contacte|intrebari|confidentialitate|termeni|piesa\/[^/]+)$/.test(path)) return null;
  return path.endsWith("/catalog") ? home : inner;
}
