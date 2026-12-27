import { prisma } from "@/lib/prisma";
import { inventoryDocumentWhere } from "@/lib/operations/inventory-filter";

export type CatalogAdminSection =
  | "branduri"
  | "modele"
  | "tipuri"
  | "compatibilitati"
  | "depozite";

/**
 * Datele pentru o secțiune de administrare a catalogului.
 *
 * Forma e aceeași pentru toate secțiunile, dar se citește doar ce afișează
 * secțiunea cerută (plus lista de care are nevoie dialogul ei): înainte,
 * deschiderea oricăreia aducea toate cele cinci seturi — inclusiv cele 292 de
 * compatibilități cu modelul și brandul lor, ~256 KB degeaba.
 */
export async function getCatalogAdminData(section: CatalogAdminSection = "branduri") {
  // Compatibilitățile le cer pentru dialogul de model deschis din interiorul lor
  // (lanțul brand → model → compatibilitate, fără să părăsești formularul).
  const needBrands =
    section === "branduri" || section === "modele" || section === "compatibilitati";
  const needModels = section === "modele" || section === "compatibilitati";

  const [brands, models, types, fitments, warehouses, partCounts, years, shelves, inventories] = await Promise.all([
    needBrands
      ? prisma.brand.findMany({
          orderBy: { name: "asc" },
          include: { _count: { select: { models: true } } },
        })
      : Promise.resolve([]),
    needModels
      ? prisma.carModel.findMany({
          orderBy: [{ brand: { name: "asc" } }, { name: "asc" }],
          include: { brand: true, _count: { select: { fitments: true } } },
        })
      : Promise.resolve([]),
    section === "tipuri"
      ? prisma.productType.findMany({
          orderBy: { name: "asc" },
          // Codurile pieselor: din ele se alege poza care arată ce e tipul ăsta.
          include: { _count: { select: { products: true } }, products: { select: { id: true, externalCode: true } } },
        })
      : Promise.resolve([]),
    section === "compatibilitati"
      ? prisma.vehicleFitment.findMany({
          orderBy: [{ carModel: { name: "asc" } }, { label: "asc" }],
          include: {
            carModel: { include: { brand: true } },
            _count: { select: { products: true, productFitments: true } },
          },
        })
      : Promise.resolve([]),
    section === "depozite"
      ? prisma.warehouse.findMany({
          orderBy: { name: "asc" },
          include: {
            _count: {
              select: {
                stocks: { where: { quantity: { gt: 0 } } },
                documents: true,
              },
            },
          },
        })
      : Promise.resolve([]),
    // Câte piese din catalog se potrivesc pe fiecare marcă și pe fiecare model
    // (o piesă bună pe două modele se numără o dată la marcă).
    section === "branduri" || section === "modele"
      ? prisma.$queryRaw<{ id: string; parts: number }[]>`
          SELECT COALESCE(f."carModelId", m."brandId") AS id, COUNT(DISTINCT x.id)::int AS parts
          FROM (SELECT id, "fitmentId" FROM "Product" UNION SELECT "productId", "fitmentId" FROM "ProductFitment") x
          JOIN "VehicleFitment" f ON f.id = x."fitmentId"
          JOIN "CarModel" m ON m.id = f."carModelId"
          GROUP BY GROUPING SETS ((f."carModelId"), (m."brandId"))`
      : Promise.resolve([]),
    // Câte piese avem pentru o mașină din fiecare an.
    section === "compatibilitati"
      ? prisma.$queryRaw<{ year: number; parts: number }[]>`
          SELECT y::int AS year, COUNT(DISTINCT x.id)::int AS parts
          FROM generate_series(1970, EXTRACT(YEAR FROM now())::int) AS y
          JOIN "VehicleFitment" f ON f."yearStart" <= y AND (f."yearOpenEnded" OR COALESCE(f."yearEnd", f."yearStart") >= y)
          JOIN (SELECT id, "fitmentId" FROM "Product" UNION SELECT "productId", "fitmentId" FROM "ProductFitment") x
            ON x."fitmentId" = f.id
          GROUP BY 1 ORDER BY 1`
      : Promise.resolve([]),
    section === "depozite"
      ? prisma.$queryRaw<{ id: string; pieces: number; unpriced: number; valueLei: number }[]>`
          SELECT s."warehouseId" AS id, SUM(s.quantity)::int AS pieces,
                 COALESCE(SUM(s.quantity) FILTER (WHERE p."salePriceLei" IS NULL), 0)::int AS unpriced,
                 COALESCE(SUM(s.quantity * p."salePriceLei"), 0)::float AS "valueLei"
          FROM "WarehouseStock" s JOIN "Product" p ON p.id = s."productId"
          WHERE s.quantity > 0 GROUP BY 1`
      : Promise.resolve([]),
    section === "depozite"
      ? prisma.stockDocument.groupBy({
          by: ["warehouseId"],
          where: inventoryDocumentWhere(),
          _max: { documentDate: true },
        })
      : Promise.resolve([]),
  ]);

  return {
    brands,
    models,
    types,
    fitments,
    warehouses,
    /** Piese din catalog, după id-ul mărcii sau al modelului. */
    parts: Object.fromEntries(partCounts.map((row) => [row.id, row.parts])) as Record<string, number>,
    years,
    /** Bucățile de pe rafturile fiecărui depozit și cât fac la prețul de vânzare. */
    shelves: Object.fromEntries(shelves.map((row) => [row.id, row])) as Record<string, (typeof shelves)[number]>,
    lastInventory: Object.fromEntries(inventories.map((row) => [row.warehouseId, row._max.documentDate])) as Record<string, Date | null>,
  };
}

export type CatalogAdminData = Awaited<ReturnType<typeof getCatalogAdminData>>;
export type ModelRow = CatalogAdminData["models"][number];
export type FitmentRow = CatalogAdminData["fitments"][number];
