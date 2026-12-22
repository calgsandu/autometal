/**
 * Preț de vânzare implicit = dublul costului de achiziție, rotunjit la 50 lei
 * (pentru piese mărunte sub 12,50 lei, rotunjit în sus la 5 lei ca să nu dea 0 lei).
 */
export function computeSalePrice(costLei: number | null): number | null {
  if (costLei == null) return null;
  if (costLei <= 0) return 0;
  const doubled = costLei * 2;
  const rounded50 = Math.round(doubled / 50) * 50;
  return rounded50 > 0 ? rounded50 : Math.ceil(doubled / 5) * 5;
}

export type ProductPricing = {
  costLei: number | null;
  salePriceLei: number | null;
};

/**
 * Recepția stabilește costul: dacă prețul recepționat diferă de costul din fișa
 * produsului, costul îl urmează. Prețul de vânzare se recalculează DOAR dacă era
 * cel automat — prețurile ajustate manual rămân neatinse.
 * Întoarce null când nu e nimic de schimbat.
 */
export function receiptPricingUpdate(
  current: ProductPricing,
  receivedCostLei: number,
): { costLei: number; salePriceLei?: number | null } | null {
  if (!Number.isFinite(receivedCostLei) || receivedCostLei < 0) return null;
  if (current.costLei === receivedCostLei) return null;

  const wasAuto =
    current.salePriceLei == null ||
    current.salePriceLei === computeSalePrice(current.costLei);

  return wasAuto
    ? { costLei: receivedCostLei, salePriceLei: computeSalePrice(receivedCostLei) }
    : { costLei: receivedCostLei };
}
