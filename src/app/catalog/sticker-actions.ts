"use server";

import { requireCurrentAppUser } from "@/lib/auth/access";
import { canWriteCatalog } from "@/lib/roles";
import { labelCompatibility, loadLabelProducts } from "@/lib/labels/request";

/**
 * Codul și denumirea pentru rândurile adăugate în lista de stickere fără ele
 * (din recepție, inventar, fișa produsului) — o singură cerere pentru toate.
 */
export async function stickerDetailsAction(ids: string[]) {
  const user = await requireCurrentAppUser();
  if (!canWriteCatalog(user.role)) return [];
  // Lista vine din browser, deci tipul de mai sus e doar o promisiune.
  const asked = Array.isArray(ids) ? ids.filter((id) => typeof id === "string").slice(0, 200) : [];
  const products = await loadLabelProducts(asked);
  return products.map((product) => ({
    id: product.id,
    code: product.externalCode ?? "",
    alternativeCode: product.alternativeCode ?? "",
    name: product.description,
    compatibility: labelCompatibility(product),
  }));
}
