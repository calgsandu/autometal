"use client";

import { useEffect } from "react";
import { modelTypeSuffix } from "@/lib/vitrina/seo";
import { slugify } from "@/lib/vitrina/slug";

/** Linkurile vechi, `?tip=prag`, trimise deja clienților: duc la pagina categoriei. */
export function OldTypeLink({ base }: { base: string }) {
  useEffect(() => {
    const type = slugify(new URLSearchParams(window.location.search).get("tip") ?? "");
    // Încărcare întreagă, nu prin router: un tip necunoscut se întoarce aici de pe
    // server, fără `?tip=`, deci nu se poate învârti în cerc.
    if (type) window.location.replace(modelTypeSuffix(base, type));
  }, [base]);
  return null;
}
