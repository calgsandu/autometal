"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * „Nu găsești piesa?” închide paginile catalogului: pe prima, cu mașina care pleacă reparată;
 * pe celelalte, o bandă scurtă. Sub contacte, întrebări și textele legale nu apare.
 * Pe server adresa are și limba în față, deci se compară doar sfârșitul ei.
 */
export function Closing({ home, inner }: { home: ReactNode; inner: ReactNode }) {
  const path = usePathname();
  if (/\/(contacte|intrebari|confidentialitate|termeni)$/.test(path)) return null;
  return path.endsWith("/catalog") ? home : inner;
}
