import { prisma } from "@/lib/prisma";
import { priceMoves } from "@/lib/reports/price-moves";

const PAGE_SIZE = 60;

export type PriceChangeRow = {
  id: string;
  createdAt: Date;
  product: {
    id: string;
    externalCode: string | null;
    description: string;
    fitment: {
      label: string;
      yearStart: number | null;
      yearEnd: number | null;
      yearOpenEnded: boolean;
      carModel: { name: string; brand: { name: string } };
    };
  };
  changedByName: string | null;
  costBefore: number | null;
  costAfter: number | null;
  saleBefore: number | null;
  saleAfter: number | null;
  euroBefore: number | null;
  euroAfter: number | null;
};

const toNumber = (value: { toString(): string } | null) =>
  value === null ? null : Number(value);

const moneyColumns = {
  costLeiBefore: true,
  costLeiAfter: true,
  salePriceLeiBefore: true,
  salePriceLeiAfter: true,
} as const;

type Decimals = Record<keyof typeof moneyColumns, { toString(): string } | null>;

const moneyOf = (change: Decimals) => ({
  costBefore: toNumber(change.costLeiBefore),
  costAfter: toNumber(change.costLeiAfter),
  saleBefore: toNumber(change.salePriceLeiBefore),
  saleAfter: toNumber(change.salePriceLeiAfter),
});

/** Schimbările după care o bucată aduce mai puțin (sau mai mult) decât înainte. */
async function changesWithProfit(way: "scazut" | "crescut") {
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    SELECT id FROM "PriceChange"
     WHERE SIGN(("salePriceLeiAfter" - "costLeiAfter") - ("salePriceLeiBefore" - "costLeiBefore")) = ${way === "crescut" ? 1 : -1}`;
  return rows.map((row) => row.id);
}

/** Ultimele modificări de preț, cel mai recent întâi. */
export async function getPriceHistoryData(params: { q?: string; page?: string; profit?: string } = {}) {
  const term = params.q?.trim();
  const profit = params.profit === "scazut" || params.profit === "crescut" ? params.profit : undefined;
  const where = {
    ...(profit ? { id: { in: await changesWithProfit(profit) } } : {}),
    ...(term
      ? {
          product: {
            OR: [
              { description: { contains: term, mode: "insensitive" as const } },
              { externalCode: { contains: term, mode: "insensitive" as const } },
            ],
          },
        }
      : {}),
  };

  // Numărul paginii vine din adresă: „1.5” sau un număr uriaș ar dărâma interogarea.
  const total = await prisma.priceChange.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(Math.max(Number.parseInt(params.page ?? "1", 10) || 1, 1), pageCount);

  const [recent, changes] = await Promise.all([
    prisma.priceChange.findMany({
      where: { createdAt: { gte: new Date(Date.now() - 30 * 86_400_000) } },
      select: moneyColumns,
    }),
    prisma.priceChange.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        createdAt: true,
        changedByName: true,
        ...moneyColumns,
        priceEuroBefore: true,
        priceEuroAfter: true,
        product: {
          select: {
            id: true,
            externalCode: true,
            description: true,
            fitment: {
              select: {
                label: true,
                yearStart: true,
                yearEnd: true,
                yearOpenEnded: true,
                carModel: { select: { name: true, brand: { select: { name: true } } } },
              },
            },
          },
        },
      },
    }),
  ]);

  return {
    filters: { q: term ?? "", profit },
    /** Ultimele 30 de zile, pentru banda paginii. */
    month: priceMoves(recent.map(moneyOf)),
    page,
    pageSize: PAGE_SIZE,
    pageCount,
    total,
    changes: changes.map((change): PriceChangeRow => ({
      id: change.id,
      createdAt: change.createdAt,
      product: change.product,
      changedByName: change.changedByName,
      ...moneyOf(change),
      euroBefore: toNumber(change.priceEuroBefore),
      euroAfter: toNumber(change.priceEuroAfter),
    })),
  };
}

export type PriceHistoryData = Awaited<ReturnType<typeof getPriceHistoryData>>;
