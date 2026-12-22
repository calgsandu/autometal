import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { SITE_URL } from "@/lib/site-url";
import { getPhotoOf } from "@/lib/vitrina/photos";
import { hasTypePages, TYPE_INDEX_FROM } from "@/lib/vitrina/seo";
import { buildCatalogSitemap } from "@/lib/vitrina/sitemap";

// Fără asta, harta ar rămâne cea de la ultima publicare a site-ului.
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Doar pagini care există: o marcă sau un model fără piese răspunde cu 404.
  const [types, models, modelTypeRows, products, photoOf] = await Promise.all([
    prisma.productType.findMany({
      select: { name: true, updatedAt: true, _count: { select: { products: true } } },
    }),
    prisma.carModel.findMany({
      where: { fitments: { some: { productFitments: { some: {} } } } },
      select: { name: true, updatedAt: true, brand: { select: { name: true, updatedAt: true } } },
    }),
    prisma.$queryRaw<
      { brandName: string; name: string; updatedAt: Date; typeName: string; count: number; total: number; types: number }[]
    >`
      SELECT *, COUNT(*) OVER (PARTITION BY "modelId")::int AS types
      FROM (
        SELECT cm.id AS "modelId", b.name AS "brandName", cm.name, cm."updatedAt", t.name AS "typeName",
          COUNT(DISTINCT p.id)::int AS count,
          SUM(COUNT(DISTINCT p.id)) OVER (PARTITION BY cm.id)::int AS total
        FROM "ProductFitment" pf
        JOIN "Product" p ON p.id = pf."productId"
        JOIN "ProductType" t ON t.id = p."typeId"
        JOIN "VehicleFitment" vf ON vf.id = pf."fitmentId"
        JOIN "CarModel" cm ON cm.id = vf."carModelId"
        JOIN "Brand" b ON b.id = cm."brandId"
        GROUP BY cm.id, b.name, t.name
      ) AS rows
    `,
    prisma.product.findMany({ select: { id: true, externalCode: true, updatedAt: true } }),
    getPhotoOf(),
  ]);

  return buildCatalogSitemap(SITE_URL, {
    types: types.filter((type) => type._count.products >= TYPE_INDEX_FROM),
    brands: [...new Map(models.map(({ brand }) => [brand.name, brand])).values()],
    models: models.map(({ brand, ...model }) => ({ ...model, brandName: brand.name })),
    modelTypes: modelTypeRows.filter((row) => hasTypePages(row.total, row.types) && row.count >= TYPE_INDEX_FROM),
    products: products.map(({ id, externalCode, updatedAt }) => ({
      id,
      updatedAt,
      image: photoOf({ id, code: externalCode }),
    })),
  });
}
