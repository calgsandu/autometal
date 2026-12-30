import { revalidatePath, updateTag } from "next/cache";
import { CATALOG_TAG } from "@/lib/vitrina/catalog-cache";

/**
 * Paginile vitrinei stau gata făcute, în română și în rusă. Orice schimbare de
 * piese, mărci, modele sau tipuri le scoate din cache, cu tot cu datele lor;
 * următoarea vizită le reface.
 */
export function revalidateVitrina() {
  updateTag(CATALOG_TAG);
  revalidatePath("/(vitrina)/[locale]/catalog", "layout");
}
