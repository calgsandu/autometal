import type { Prisma } from "@/generated/prisma/client";
import { recordPriceChange } from "@/lib/catalog/price-history";
import { receiptPricingUpdate } from "@/lib/catalog/pricing";

export type CostUpdate = {
  productId: string;
  previousCostLei: number | null;
  costLei: number;
  salePriceLei?: number | null;
};

/**
 * Aliniază fișa produsului la prețul recepționat și scrie în istoricul de
 * prețuri (`PriceChange`). Dacă există deja o recepție mai nouă decât
 * `options.documentDate` pentru același produs, nu suprascrie prețul curent cu
 * un cost istoric.
 */
export async function applyReceiptCost(
  tx: Prisma.TransactionClient,
  productId: string,
  unitCostLei: number | null,
  actor?: { id?: string | null; name?: string | null; email?: string | null } | null,
  options?: { documentDate?: Date; excludeDocumentId?: string },
): Promise<CostUpdate | null> {
  if (unitCostLei == null) return null;

  if (options?.documentDate) {
    const newerReceipt = await tx.stockDocumentLine.findFirst({
      where: {
        productId,
        unitCostLei: { not: null },
        document: {
          type: "RECEIPT",
          documentDate: { gt: options.documentDate },
          ...(options.excludeDocumentId ? { NOT: { id: options.excludeDocumentId } } : {}),
        },
      },
      select: { id: true },
    });
    if (newerReceipt) return null;
  }

  const before = await tx.product.findUnique({
    where: { id: productId },
    select: { costLei: true, salePriceLei: true, priceEuro: true },
  });
  if (!before) return null;

  const current = {
    costLei: before.costLei == null ? null : Number(before.costLei),
    salePriceLei: before.salePriceLei == null ? null : Number(before.salePriceLei),
  };
  const update = receiptPricingUpdate(current, unitCostLei);
  if (!update) return null;

  const after = await tx.product.update({
    where: { id: productId },
    data: update,
    select: { costLei: true, salePriceLei: true, priceEuro: true },
  });
  await recordPriceChange(tx, productId, before, after, actor ?? null);
  return { productId, previousCostLei: current.costLei, ...update };
}
