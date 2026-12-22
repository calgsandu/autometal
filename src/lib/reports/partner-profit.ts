import { firstOfMonthOffset } from "@/lib/operations/date-input";
import { prisma } from "@/lib/prisma";

type Row = {
  partner_id: string | null;
  partner_name: string | null;
  sales_count: number;
  quantity: number;
  revenue_lei: number;
  cost_lei: number;
  last_sale: Date | null;
};

export type PartnerProfitRow = {
  partnerId: string | null;
  name: string;
  salesCount: number;
  quantity: number;
  revenueLei: number;
  costLei: number;
  profitLei: number;
  marginPercent: number | null;
  lastSale: Date | null;
};

/**
 * Cine aduce banii: venit net (vânzări − retururi), cost și profit pe client, pe ultimele `months` luni.
 * Vânzările fără partener (clientul de tejghea) se strâng într-un singur rând.
 */
export async function getPartnerProfitData(months = 12, limit = 30) {
  const from = firstOfMonthOffset(new Date(), months);

  const rows = await prisma.$queryRaw<Row[]>`
    SELECT COALESCE(d."partnerId", s."partnerId") AS partner_id,
           MAX(pa.name) AS partner_name,
           COUNT(DISTINCT d.id) FILTER (WHERE d.type = 'SALE')::int AS sales_count,
           COALESCE(SUM(CASE WHEN d.type = 'RETURN' THEN -COALESCE(l.quantity, 0) ELSE COALESCE(l.quantity, 0) END), 0)::int AS quantity,
           COALESCE(SUM((CASE WHEN d.type = 'RETURN' THEN -1 ELSE 1 END) * COALESCE(l.quantity, 0) * COALESCE(l."unitPriceEuro", 0)), 0)::float8 AS revenue_lei,
           COALESCE(SUM((CASE WHEN d.type = 'RETURN' THEN -1 ELSE 1 END) * COALESCE(l.quantity, 0) * CASE
             WHEN l."productId" IS NOT NULL THEN COALESCE(l."unitCostLei", p."costLei", 0)
             ELSE COALESCE(l."unitCostLei", 0)
           END), 0)::float8 AS cost_lei,
           MAX(d."documentDate") FILTER (WHERE d.type = 'SALE') AS last_sale
    FROM "StockDocument" d
    LEFT JOIN "StockDocument" s ON s.id = d."sourceDocumentId"
    LEFT JOIN "StockDocumentLine" l ON l."documentId" = d.id
    LEFT JOIN "Product" p ON p.id = l."productId"
    LEFT JOIN "Partner" pa ON pa.id = COALESCE(d."partnerId", s."partnerId")
    WHERE d.type IN ('SALE', 'RETURN') AND d."documentDate" >= ${from}
    GROUP BY COALESCE(d."partnerId", s."partnerId")
    ORDER BY revenue_lei DESC
    LIMIT ${limit}`;

  return rows.map((row): PartnerProfitRow => {
    const profitLei = row.revenue_lei - row.cost_lei;
    return {
      partnerId: row.partner_id,
      name: row.partner_name ?? "Clienți de tejghea (fără partener)",
      salesCount: row.sales_count,
      quantity: row.quantity,
      revenueLei: row.revenue_lei,
      costLei: row.cost_lei,
      profitLei,
      marginPercent: row.revenue_lei > 0 ? (profitLei / row.revenue_lei) * 100 : null,
      lastSale: row.last_sale,
    };
  });
}

export type PartnerProfitData = Awaited<ReturnType<typeof getPartnerProfitData>>;
