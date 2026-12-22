import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { SITE_URL } from "@/lib/site-url";
import { getPhotoOf } from "@/lib/vitrina/photos";
import { TYPE_INDEX_FROM } from "@/lib/vitrina/seo";
import { buildCatalogSitemap } from "@/lib/vitrina/sitemap";

// Fără asta, harta ar rămâne cea de la ultima publicare a site-ului.
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Doar pagini care există: o marcă sau un model fără piese răspunde cu 404.
  const [types, models, products, photoOf] = await Promise.all([
    prisma.productType.findMany({
      select: { name: true, updatedAt: true, _count: { select: { products: true } } },
    }),
    prisma.carModel.findMany({
      where: { fitments: { some: { productFitments: { some: {} } } } },
      select: { name: true, updatedAt: true, brand: { select: { name: true, updatedAt: true } } },
    }),
    prisma.product.findMany({ select: { id: true, externalCode: true, updatedAt: true } }),
    getPhotoOf(),
  ]);

  return buildCatalogSitemap(SITE_URL, {
    types: types.filter((type) => type._count.products >= TYPE_INDEX_FROM),
    brands: [...new Map(models.map(({ brand }) => [brand.name, brand])).values()],
    models: models.map(({ brand, ...model }) => ({ ...model, brandName: brand.name })),
    products: products.map(({ id, externalCode, updatedAt }) => ({
      id,
      updatedAt,
      image: photoOf({ id, code: externalCode }),
    })),
  });
}
