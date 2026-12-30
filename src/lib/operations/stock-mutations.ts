import { Prisma } from "@/generated/prisma/client";

export async function nextStockDocumentNumber(
  tx: Prisma.TransactionClient,
  type: "RECEIPT" | "ADJUSTMENT" | "SALE" | "RETURN",
) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`stockdoc:${type}`}))`;
  const last = await tx.stockDocument.findFirst({
    where: { type },
    orderBy: { number: "desc" },
    select: { number: true },
  });
  return (last?.number ?? 0) + 1;
}

export async function ensureWarehouseStockRow(
  tx: Prisma.TransactionClient,
  productId: string,
  warehouseId: string,
) {
  const existing = await tx.warehouseStock.findUnique({
    where: { productId_warehouseId: { productId, warehouseId } },
  });
  if (existing) return existing;

  // Serializăm inițializarea primului rând de stoc pe produs ca două tranzacții
  // paralele pe depozite diferite să nu dubleze `product.stock` moștenit din import.
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`whstock-init:${productId}`}))`;
  const rechecked = await tx.warehouseStock.findUnique({
    where: { productId_warehouseId: { productId, warehouseId } },
  });
  if (rechecked) return rechecked;

  const [otherRows, warehouse] = await Promise.all([
    tx.warehouseStock.count({ where: { productId } }),
    tx.warehouse.findUnique({
      where: { id: warehouseId },
      select: { isDefault: true },
    }),
  ]);
  const product =
    otherRows === 0
      ? await tx.product.findUnique({
          where: { id: productId },
          select: { stock: true },
        })
      : null;

  // Dacă produsul importat are stoc agregat fără rânduri pe depozite, iar prima
  // operațiune atinge un depozit secundar (ex. „Marfă în tranzit"), stocul inițial
  // se pune în depozitul implicit, nu în cel secundar.
  if (otherRows === 0 && (product?.stock ?? 0) > 0 && !warehouse?.isDefault) {
    const defaultWarehouse = await tx.warehouse.findFirst({
      where: { isDefault: true, active: true },
      select: { id: true },
    });
    if (defaultWarehouse && defaultWarehouse.id !== warehouseId) {
      await tx.warehouseStock.upsert({
        where: {
          productId_warehouseId: {
            productId,
            warehouseId: defaultWarehouse.id,
          },
        },
        create: {
          productId,
          warehouseId: defaultWarehouse.id,
          quantity: product?.stock ?? 0,
        },
        update: {},
      });
      return tx.warehouseStock.upsert({
        where: { productId_warehouseId: { productId, warehouseId } },
        create: { productId, warehouseId, quantity: 0 },
        update: {},
      });
    }
  }

  return tx.warehouseStock.upsert({
    where: { productId_warehouseId: { productId, warehouseId } },
    create: { productId, warehouseId, quantity: product?.stock ?? 0 },
    update: {},
  });
}

export async function decrementWarehouseStock(
  tx: Prisma.TransactionClient,
  productId: string,
  warehouseId: string,
  quantity: number,
) {
  const stock = await ensureWarehouseStockRow(tx, productId, warehouseId);
  const rows = await tx.$queryRaw<{ quantity: number }[]>`
    UPDATE "WarehouseStock"
    SET quantity = quantity - ${quantity}, "updatedAt" = now()
    WHERE id = ${stock.id} AND quantity >= ${quantity}
    RETURNING quantity`;
  if (rows.length !== 1) {
    throw new Error(
      "Stoc insuficient în locația selectată (modificat între timp).",
    );
  }
}

export async function syncProductAggregateStock(
  tx: Prisma.TransactionClient,
  productId: string,
) {
  await syncProductAggregateStocks(tx, [productId]);
}

/**
 * Inventarul atinge zeci de poziții deodată. Făcute rând cu rând, interogările
 * depășesc limita de 5 s a tranzacției interactive (fiecare drum la Neon costă
 * zeci de ms), așa că pașii de mai jos lucrează pe loturi: câte o interogare
 * pentru toate produsele, nu câte una pentru fiecare.
 */

/** Rândurile de stoc ale unui depozit, create dacă lipsesc. Întoarce cantitățile curente. */
export async function ensureWarehouseStockRows(
  tx: Prisma.TransactionClient,
  productIds: string[],
  warehouseId: string,
): Promise<Map<string, number>> {
  const unique = [...new Set(productIds)];
  if (unique.length === 0) return new Map();

  const existing = await tx.warehouseStock.findMany({
    where: { warehouseId, productId: { in: unique } },
    select: { productId: true, quantity: true },
  });
  const quantities = new Map(existing.map((row) => [row.productId, row.quantity]));

  const missing = unique.filter((productId) => !quantities.has(productId));
  if (missing.length > 0) {
    // Primul rând al unui produs preia stocul agregat în depozitul implicit;
    // următoarele pornesc de la 0 (altfel stocul s-ar dubla).
    const [rowsElsewhere, products, warehouse, defaultWarehouse] = await Promise.all([
      tx.warehouseStock.groupBy({
        by: ["productId"],
        where: { productId: { in: missing } },
        _count: { _all: true },
      }),
      tx.product.findMany({
        where: { id: { in: missing } },
        select: { id: true, stock: true },
      }),
      tx.warehouse.findUnique({
        where: { id: warehouseId },
        select: { isDefault: true },
      }),
      tx.warehouse.findFirst({
        where: { isDefault: true, active: true },
        select: { id: true },
      }),
    ]);
    const hasRows = new Set(rowsElsewhere.map((row) => row.productId));
    const stockById = new Map(products.map((product) => [product.id, product.stock ?? 0]));
    const seedIntoDefaultElsewhere =
      !warehouse?.isDefault && defaultWarehouse && defaultWarehouse.id !== warehouseId;

    if (seedIntoDefaultElsewhere) {
      const legacyDefaultRows = missing
        .filter((productId) => !hasRows.has(productId) && (stockById.get(productId) ?? 0) > 0)
        .map((productId) => ({
          productId,
          warehouseId: defaultWarehouse.id,
          quantity: stockById.get(productId) ?? 0,
        }));
      if (legacyDefaultRows.length > 0) {
        await tx.warehouseStock.createMany({ data: legacyDefaultRows, skipDuplicates: true });
        for (const row of legacyDefaultRows) hasRows.add(row.productId);
      }
    }

    const created = missing.map((productId) => ({
      productId,
      warehouseId,
      quantity: hasRows.has(productId) ? 0 : (stockById.get(productId) ?? 0),
    }));
    await tx.warehouseStock.createMany({ data: created, skipDuplicates: true });
    const reread = await tx.warehouseStock.findMany({
      where: { warehouseId, productId: { in: missing } },
      select: { productId: true, quantity: true },
    });
    for (const row of reread) quantities.set(row.productId, row.quantity);
  }

  return quantities;
}

/**
 * Aplică toate diferențele dintr-un depozit într-un singur UPDATE.
 *
 * `allowNegative` e pentru reversarea unui document care se mută în alt
 * depozit: marfa poate fi între timp vândută din cel vechi, iar reversarea a
 * avut dintotdeauna voie să-l ducă sub zero. Fiecare produs trebuie să apară
 * o SINGURĂ dată — un UPDATE ... FROM (VALUES …) cu chei duplicate ar aplica
 * doar una dintre potriviri, deci cantitățile se însumează înainte de apel.
 */
export async function applyWarehouseStockDeltas(
  tx: Prisma.TransactionClient,
  warehouseId: string,
  deltas: { productId: string; quantity: number }[],
  options: { allowNegative?: boolean } = {},
) {
  if (deltas.length === 0) return;

  const values = deltas.map(
    (delta) => Prisma.sql`(${delta.productId}::text, ${delta.quantity}::int)`,
  );
  const floor = options.allowNegative ? Prisma.empty : Prisma.sql`AND w.quantity + v.delta >= 0`;
  const updated = await tx.$executeRaw`
    UPDATE "WarehouseStock" w
    SET quantity = w.quantity + v.delta, "updatedAt" = now()
    FROM (VALUES ${Prisma.join(values)}) AS v(product_id, delta)
    WHERE w."productId" = v.product_id
      AND w."warehouseId" = ${warehouseId}
      ${floor}`;

  if (updated !== deltas.length) {
    throw new Error(
      "Stoc insuficient în locația selectată pentru cel puțin un produs (modificat între timp).",
    );
  }
}

/** Însumează cantitățile pe produs — un produs poate apărea pe mai multe linii. */
export function sumDeltasByProduct(
  entries: { productId: string; quantity: number }[],
): { productId: string; quantity: number }[] {
  const totals = new Map<string, number>();
  for (const entry of entries) {
    totals.set(entry.productId, (totals.get(entry.productId) ?? 0) + entry.quantity);
  }
  return [...totals].map(([productId, quantity]) => ({ productId, quantity }));
}

/** Recalculează `Product.stock` pentru toate produsele atinse, într-un singur UPDATE. */
export async function syncProductAggregateStocks(
  tx: Prisma.TransactionClient,
  productIds: string[],
) {
  const unique = [...new Set(productIds)];
  if (unique.length === 0) return;

  // Produsul se blochează ÎNAINTE de însumare: două operații pe depozite diferite
  // citeau fiecare suma fără modificarea celeilalte, iar totalul rămânea greșit.
  await tx.$queryRaw`
    SELECT id FROM "Product" WHERE id IN (${Prisma.join(unique)}) ORDER BY id FOR UPDATE`;
  await tx.$executeRaw`
    UPDATE "Product" p
    SET stock = COALESCE(s.total, 0), "manuallyEdited" = true, "updatedAt" = now()
    FROM (
      SELECT pr.id AS product_id,
             (SELECT COALESCE(SUM(w.quantity), 0)::int
                FROM "WarehouseStock" w WHERE w."productId" = pr.id) AS total
        FROM "Product" pr
       WHERE pr.id IN (${Prisma.join(unique)})
    ) s
    WHERE p.id = s.product_id`;
}
