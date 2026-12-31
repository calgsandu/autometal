import { prisma } from "@/lib/prisma";

const PAGE_SIZE = 60;

export type PriceChangeRow = {
  id: string;
  createdAt: Date;
  productId: string;
  code: string | null;
  description: string;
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

/** Ultimele modificări de preț, cel mai recent întâi. */
export async function getPriceHistoryData(params: { q?: string; page?: string } = {}) {
  const term = params.q?.trim();
  const where = term
    ? {
        product: {
          OR: [
            { description: { contains: term, mode: "insensitive" as const } },
            { externalCode: { contains: term, mode: "insensitive" as const } },
          ],
        },
      }
    : {};

  // Numărul paginii vine din adresă: „1.5” sau un număr uriaș ar dărâma interogarea.
  const total = await prisma.priceChange.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(Math.max(Number.parseInt(params.page ?? "1", 10) || 1, 1), pageCount);

  const changes = await prisma.priceChange.findMany({
    where,
    orderBy: { createdAt: "desc" },
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    select: {
      id: true,
      createdAt: true,
      productId: true,
      changedByName: true,
      costLeiBefore: true,
      costLeiAfter: true,
      salePriceLeiBefore: true,
      salePriceLeiAfter: true,
      priceEuroBefore: true,
      priceEuroAfter: true,
      product: { select: { externalCode: true, description: true } },
    },
  });

  return {
    filters: { q: term ?? "" },
    page,
    pageSize: PAGE_SIZE,
    pageCount,
    total,
    changes: changes.map((change): PriceChangeRow => ({
      id: change.id,
      createdAt: change.createdAt,
      productId: change.productId,
      code: change.product.externalCode,
      description: change.product.description,
      changedByName: change.changedByName,
      costBefore: toNumber(change.costLeiBefore),
      costAfter: toNumber(change.costLeiAfter),
      saleBefore: toNumber(change.salePriceLeiBefore),
      saleAfter: toNumber(change.salePriceLeiAfter),
      euroBefore: toNumber(change.priceEuroBefore),
      euroAfter: toNumber(change.priceEuroAfter),
    })),
  };
}

export type PriceHistoryData = Awaited<ReturnType<typeof getPriceHistoryData>>;
