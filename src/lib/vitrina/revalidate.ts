import { revalidatePath } from "next/cache";

/**
 * Paginile vitrinei stau gata făcute, în română și în rusă. Orice schimbare de
 * piese, mărci, modele sau tipuri le scoate din cache; următoarea vizită le reface.
 */
export function revalidateVitrina() {
  revalidatePath("/(vitrina)/[locale]/catalog", "layout");
}
