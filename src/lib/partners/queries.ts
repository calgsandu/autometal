import { prisma } from "@/lib/prisma";
import { getPartnerBalances } from "@/lib/partners/debt";

type SupplierReceiptStats = {
  partnerId: string;
  receiptCount: number;
  suppliedLei: number;
  lastReceiptAt: Date | null;
};

/**
 * Furnizorii cu statistici reale de aprovizionare (recepții + comenzi externe).
 * Un partener `BOTH` își păstrează și `balanceLei` (soldul de client), ca să poată
 * fi consultat în Fișă.
 */
export async function getPartnersData() {
  const [partners, balances, receiptStats] = await Promise.all([
    prisma.partner.findMany({
      where: { kind: { in: ["SUPPLIER", "BOTH"] } },
      orderBy: { name: "asc" },
      include: {
        _count: {
          select: {
            documents: true,
            paymentAccounts: true,
            externalOrders: true,
            externalLines: true,
          },
        },
      },
    }),
    getPartnerBalances(),
    prisma.$queryRaw<SupplierReceiptStats[]>`
      SELECT d."partnerId" AS "partnerId",
             COUNT(*)::int AS "receiptCount",
             COALESCE(SUM(COALESCE(d."totalLei", d."totalEuro")), 0)::float8 AS "suppliedLei",
             MAX(d."documentDate") AS "lastReceiptAt"
        FROM "StockDocument" d
       WHERE d.type = 'RECEIPT' AND d."partnerId" IS NOT NULL
       GROUP BY d."partnerId"
    `,
  ]);

  const statsByPartner = new Map(receiptStats.map((row) => [row.partnerId, row]));

  return {
    partners: partners.map((partner) => {
      const stats = statsByPartner.get(partner.id);
      return {
        ...partner,
        balanceLei: partner.kind === "BOTH" ? (balances.get(partner.id) ?? 0) : 0,
        receiptCount: stats?.receiptCount ?? 0,
        suppliedLei: Math.round((stats?.suppliedLei ?? 0) * 100) / 100,
        lastReceiptAt: stats?.lastReceiptAt ?? null,
      };
    }),
  };
}

export async function getSupplierDetail(supplierId: string) {
  const [receipts, externalOrders] = await Promise.all([
    prisma.stockDocument.findMany({
      where: { type: "RECEIPT", partnerId: supplierId },
      select: {
        id: true,
        number: true,
        documentDate: true,
        externalNumber: true,
        totalLei: true,
        warehouse: { select: { name: true } },
        _count: { select: { lines: true } },
      },
      orderBy: { documentDate: "desc" },
      take: 30,
    }),
    prisma.externalOrder.findMany({
      where: { supplierId },
      select: {
        id: true,
        number: true,
        status: true,
        customerName: true,
        productName: true,
        productCode: true,
        quantity: true,
        supplierPriceLei: true,
        salePriceLei: true,
        createdAt: true,
      },
      orderBy: { number: "desc" },
      take: 30,
    }),
  ]);

  return { receipts, externalOrders };
}

export type PartnersData = Awaited<ReturnType<typeof getPartnersData>>;
export type PartnerRow = PartnersData["partners"][number];
export type SupplierDetail = Awaited<ReturnType<typeof getSupplierDetail>>;
