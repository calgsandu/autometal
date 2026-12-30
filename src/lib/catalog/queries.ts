import { prisma } from "@/lib/prisma";
import { findMatchingProductIds } from "@/lib/catalog/product-match";
import { searchedNumber } from "@/lib/searched-number";
import { countByState } from "@/lib/catalog/stock-state";
import type { Prisma } from "@/generated/prisma/client";

/**
 * Filtrele catalogului. Restul secțiunilor și-au primit ruta proprie, deci
 * fiecare își declară singură parametrii — aici rămân doar cei ai catalogului.
 */
export type CatalogSearchParams = {
  q?: string;
  brand?: string;
  model?: string;
  /** Varianta modelului (anii), ca pasul 3 de la Polcar. */
  fitment?: string;
  type?: string;
  year?: string;
  /** "1" = doar produsele cu stoc; "ok" = peste pragul minim; "mic" = aproape terminate (de comandat); "0" = fără stoc. */
  stoc?: string;
  /** "0" = fără preț de vânzare (de completat). */
  page?: string;
};

const PAGE_SIZE = 100;

/**
 * „Aproape terminat": mai sunt câteva bucăți, dar cel mult pragul din fișă
 * (stocul minim, implicit 3). Cele la zero au lista lor („Fără stoc").
 */
export const lowStockWhere: Prisma.ProductWhereInput = {
  stock: { gt: 0 },
  OR: [
    { minStock: null, stock: { lte: 3 } },
    { stock: { lte: prisma.product.fields.minStock } },
  ],
};

export type CatalogOptions = {
  /** ANGAJAT vede doar produsele cu stoc pozitiv. */
  onlyInStock?: boolean;
};

const PRODUCT_INCLUDE = {
  type: true,
  fitment: {
    include: {
      carModel: {
        include: {
          brand: true,
        },
      },
    },
  },
  productFitments: {
    include: {
      fitment: {
        include: {
          carModel: { include: { brand: true } },
        },
      },
    },
  },
  warehouseStocks: {
    select: {
      warehouseId: true,
      quantity: true,
      warehouse: { select: { name: true } },
    },
    orderBy: { warehouse: { name: "asc" as const } },
  },
} satisfies Prisma.ProductInclude;

const ALPHABETICAL_ORDER: Prisma.ProductOrderByWithRelationInput[] = [
  { fitment: { carModel: { brand: { name: "asc" } } } },
  { fitment: { carModel: { name: "asc" } } },
  { fitment: { yearStart: "asc" } },
  { fitment: { label: "asc" } },
  { description: "asc" },
  { id: "asc" },
];

export async function getCatalogData(
  params: CatalogSearchParams,
  options: CatalogOptions = {},
) {
  const query = params.q?.trim() ?? "";
  const matchedIds = query ? await findMatchingProductIds(query, 500) : null;
  const stockFilter: Prisma.ProductWhereInput[] = [];
  if (options.onlyInStock || params.stoc === "1") stockFilter.push({ stock: { gt: 0 } });
  if (params.stoc === "mic") stockFilter.push(lowStockWhere);
  if (params.stoc === "ok") {
    stockFilter.push({
      OR: [
        { minStock: null, stock: { gt: 3 } },
        { minStock: { not: null }, stock: { gt: prisma.product.fields.minStock } },
      ],
    });
  }
  if (params.stoc === "0") stockFilter.push({ OR: [{ stock: null }, { stock: { lte: 0 } }] });
  const withStock = (base: Prisma.ProductWhereInput): Prisma.ProductWhereInput =>
    stockFilter.length > 0 ? { AND: [base, ...stockFilter] } : base;
  const base = buildProductWhere(params, matchedIds);
  const where = withStock(base);
  const requestedPage = normalizePage(params.page);

  const [
    brands,
    models,
    types,
    warehouses,
    fitments,
    stockGroups,
    pagedResult,
  ] = await Promise.all([
    prisma.brand.findMany({ orderBy: { name: "asc" } }),
    prisma.carModel.findMany({
      where: params.brand ? { brandId: params.brand } : undefined,
      orderBy: { name: "asc" },
    }),
    prisma.productType.findMany({ orderBy: { name: "asc" } }),
    prisma.warehouse.findMany({
      where: { active: true },
      select: { id: true, name: true, isDefault: true },
      orderBy: [{ isDefault: "desc" }, { name: "asc" }],
    }),
    params.model
      ? prisma.vehicleFitment.findMany({
          where: {
            carModelId: params.model,
            OR: [{ products: { some: {} } }, { productFitments: { some: {} } }],
          },
          orderBy: [{ yearStart: "asc" }, { yearEnd: "asc" }],
        })
      : [],
    // Starea raftului pentru banda de sus: aceleași filtre, dar fără cel de stoc.
    prisma.product.groupBy({
      by: ["stock", "minStock"],
      where: options.onlyInStock ? { AND: [base, { stock: { gt: 0 } }] } : base,
      _count: true,
    }),
    (async () => {
      if (matchedIds) {
        // Păstrează ordinea de relevanță calculată de `findMatchingProductIds` (cod exact primul!).
        const rank = new Map(matchedIds.map((id, index) => [id, index]));
        const matchingRows = await prisma.product.findMany({
          where,
          select: { id: true },
        });
        matchingRows.sort((a, b) => (rank.get(a.id) ?? 999999) - (rank.get(b.id) ?? 999999));
        const productCount = matchingRows.length;
        const pageCount = Math.max(Math.ceil(productCount / PAGE_SIZE), 1);
        const page = Math.min(requestedPage, pageCount);
        const pageIds = matchingRows
          .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
          .map((row) => row.id);
        const fetched =
          pageIds.length > 0
            ? await prisma.product.findMany({
                where: { id: { in: pageIds } },
                include: PRODUCT_INCLUDE,
              })
            : [];
        const byId = new Map(fetched.map((p) => [p.id, p]));
        const products = pageIds.map((id) => byId.get(id)).filter((p) => p !== undefined);
        return { products, productCount, page, pageCount };
      }

      const productCount = await prisma.product.count({ where });
      const pageCount = Math.max(Math.ceil(productCount / PAGE_SIZE), 1);
      const page = Math.min(requestedPage, pageCount);
      const products = await prisma.product.findMany({
        where,
        include: PRODUCT_INCLUDE,
        orderBy: ALPHABETICAL_ORDER,
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
      });
      return { products, productCount, page, pageCount };
    })(),
  ]);

  return {
    products: pagedResult.products,
    productCount: pagedResult.productCount,
    pagination: {
      page: pagedResult.page,
      pageSize: PAGE_SIZE,
      pageCount: pagedResult.pageCount,
    },
    params: {
      q: params.q,
      brand: params.brand,
      model: params.model,
      fitment: params.fitment,
      type: params.type,
      year: params.year,
      stoc: params.stoc,
    },
    brands,
    models,
    types,
    warehouses,
    fitments,
    shelf: countByState(stockGroups),
  };
}

function normalizePage(page: string | undefined) {
  const value = Number(page ?? 1);

  if (!Number.isInteger(value) || value < 1) {
    return 1;
  }

  return value;
}

/**
 * `matchedIds` vine din `findMatchingProductIds` (cod fără spații + termeni fără
 * diacritice); e null când căutarea nu e folosită.
 */
export function buildProductWhere(
  params: CatalogSearchParams,
  matchedIds: string[] | null = null,
): Prisma.ProductWhereInput {
  const filters: Prisma.ProductWhereInput[] = [];
  const year = searchedNumber(params.year ?? "");

  if (matchedIds) {
    filters.push({ id: { in: matchedIds } });
  }

  if (params.brand) {
    filters.push(compatibleFitmentFilter({ carModel: { brandId: params.brand } }));
  }

  if (params.model) {
    filters.push(compatibleFitmentFilter({ carModelId: params.model }));
  }

  if (params.fitment) {
    filters.push(compatibleFitmentFilter({ id: params.fitment }));
  }

  if (params.type) {
    filters.push({ typeId: params.type });
  }

  if (year) {
    filters.push(
      compatibleFitmentFilter({
        AND: [
          { OR: [{ yearStart: null }, { yearStart: { lte: year } }] },
          {
            OR: [
              { yearEnd: null },
              { yearEnd: { gte: year } },
              { yearOpenEnded: true },
            ],
          },
        ],
      }),
    );
  }

  return filters.length > 0 ? { AND: filters } : {};
}

function compatibleFitmentFilter(
  fitment: Prisma.VehicleFitmentWhereInput,
): Prisma.ProductWhereInput {
  return {
    OR: [
      { fitment },
      { productFitments: { some: { fitment } } },
    ],
  };
}
