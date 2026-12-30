"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** „Nu găsești piesa?” stă sub catalog, nu și sub contacte, întrebări sau textele legale. */
export function CatalogOnly({ children }: { children: ReactNode }) {
  return /\/(contacte|intrebari|confidentialitate|termeni)$/.test(usePathname()) ? null : children;
}
