import { prisma } from "@/lib/prisma";
import { catalogQuery } from "@/lib/vitrina/catalog-cache";
import { slugify } from "@/lib/vitrina/slug";
import { displayName } from "@/lib/vitrina/display-name";
import { photosFirst } from "@/lib/vitrina/images";
import { getPhotoOf } from "@/lib/vitrina/photos";
import { isOtherSide, partTitle } from "@/lib/vitrina/part-title";
import { carName, UNIVERSAL_BRAND } from "@/lib/vitrina/phrases";
import { translateCatalogText } from "@/lib/vitrina/russian-translation";
import { buildMatcher, fold, searchEntry, type SearchEntry } from "@/lib/vitrina/search";
import {
  catalogCopy,
  localizedValue,
  type CatalogLocale,
} from "@/lib/vitrina/i18n";
import { LIST_LIMIT } from "@/lib/vitrina/seo";

export type ShowroomBrand = {
  name: string;
  slug: string;
  modelCount: number;
  productCount: number;
};

export type ShowroomType = {
  name: string;
  sourceName: string;
  slug: string;
  count: number;
};

export type ShowroomData = {
  totals: { products: number; brands: number; models: number; types: number };
  brands: ShowroomBrand[];
  types: ShowroomType[];
};

export const getShowroomData = catalogQuery("showroom", async (locale: CatalogLocale): Promise<ShowroomData> => {
  const [brandRows, typeRows, productCount, modelCount] = await Promise.all([
    prisma.$queryRaw<
      { id: string; name: string; models: bigint; products: bigint }[]
    >`
      SELECT b.id, b.name,
        COUNT(DISTINCT cm.id) AS models,
        COUNT(DISTINCT pf."productId") AS products
      FROM "Brand" b
      LEFT JOIN "CarModel" cm ON cm."brandId" = b.id
      LEFT JOIN "VehicleFitment" vf ON vf."carModelId" = cm.id
      LEFT JOIN "ProductFitment" pf ON pf."fitmentId" = vf.id
      GROUP BY b.id, b.name
      ORDER BY products DESC, b.name ASC
    `,
    prisma.productType.findMany({
      include: { _count: { select: { products: true } } },
      orderBy: { products: { _count: "desc" } },
    }),
    prisma.product.count(),
    prisma.carModel.count(),
  ]);

  const brands = brandRows
    .filter((row) => Number(row.products) > 0)
    .map((row) => ({
      name: displayName(row.name),
      slug: slugify(row.name),
      modelCount: Number(row.models),
      productCount: Number(row.products),
    }));

  const types = typeRows
    .filter((type) => type._count.products > 0)
    .map((type) => ({
      name: localizedValue(locale, type.name, type.nameRu),
      sourceName: type.name,
      slug: slugify(type.name),
      count: type._count.products,
    }));

  return {
    totals: {
      products: productCount,
      brands: brands.length,
      models: modelCount,
      types: types.length,
    },
    brands,
    types,
  };
});

/** Piesele alese de mână pentru prima pagină, după codul lor din catalog. */
const loadPartsByCode = catalogQuery("parts-by-code", async (codes: string[], locale: CatalogLocale) => {
  const rows = await prisma.product.findMany({
    where: { externalCode: { in: codes } },
    select: {
      id: true,
      externalCode: true,
      description: true,
      descriptionRu: true,
      fitment: { select: { carModel: { select: { name: true, brand: { select: { name: true } } } } } },
    },
  });
  return rows.map((row) => ({
    code: row.externalCode!,
    id: row.id,
    title: partTitle(localizedValue(locale, row.description, row.descriptionRu), locale),
    car: `${displayName(row.fitment.carModel.brand.name)} ${displayName(row.fitment.carModel.name)}`,
  }));
});

export async function getPartsByCode(codes: string[], locale: CatalogLocale) {
  const parts = await loadPartsByCode(codes, locale);
  return new Map(parts.map(({ code, ...part }) => [code, part]));
}

/** Anii de fabricație ai fiecărui model cu piese, cele cu mai multe piese primele. */
export const getModelYears = catalogQuery("model-years", async () => {
  const rows = await prisma.$queryRaw<
    { brand: string; model: string; y0: number; y1: number | null; open: boolean }[]
  >`
    SELECT b.name AS brand, cm.name AS model,
      MIN(vf."yearStart") AS y0,
      MAX(COALESCE(vf."yearEnd", vf."yearStart")) AS y1,
      BOOL_OR(vf."yearOpenEnded") AS open
    FROM "CarModel" cm
    JOIN "Brand" b ON b.id = cm."brandId"
    JOIN "VehicleFitment" vf ON vf."carModelId" = cm.id
    JOIN "ProductFitment" pf ON pf."fitmentId" = vf.id
    WHERE vf."yearStart" IS NOT NULL
    GROUP BY b.name, cm.name
    ORDER BY COUNT(DISTINCT pf."productId") DESC, cm.name ASC
  `;
  return rows.map((row) => ({
    brand: displayName(row.brand),
    brandSlug: slugify(row.brand),
    name: displayName(row.model),
    slug: slugify(row.model),
    from: row.y0,
    to: row.open ? new Date().getFullYear() : (row.y1 ?? row.y0),
  }));
});

export type VehicleIndexBrand = {
  name: string;
  slug: string;
  models: { name: string; slug: string }[];
};

/** Mărcile și modelele care au piese, pentru selectorul „Marcă → Model” din hero. */
export const getVehicleIndex = catalogQuery("vehicle-index", async (): Promise<VehicleIndexBrand[]> => {
  const rows = await prisma.$queryRaw<{ brand: string; model: string }[]>`
    SELECT DISTINCT b.name AS brand, cm.name AS model
    FROM "CarModel" cm
    JOIN "Brand" b ON b.id = cm."brandId"
    JOIN "VehicleFitment" vf ON vf."carModelId" = cm.id
    JOIN "ProductFitment" pf ON pf."fitmentId" = vf.id
  `;
  const brands = new Map<string, VehicleIndexBrand>();
  for (const row of rows) {
    const slug = slugify(row.brand);
    if (!brands.has(slug)) brands.set(slug, { name: displayName(row.brand), slug, models: [] });
    brands.get(slug)!.models.push({ name: displayName(row.model), slug: slugify(row.model) });
  }
  const collator = new Intl.Collator("ro", { numeric: true, sensitivity: "base" });
  return [...brands.values()]
    .map((brand) => ({
      ...brand,
      models: brand.models.sort((a, b) => collator.compare(a.name, b.name)),
    }))
    .sort((a, b) => collator.compare(a.name, b.name));
});

export type BrandModel = {
  id: string;
  name: string;
  slug: string;
  productCount: number;
  years: string | null;
};

export const getBrandData = catalogQuery("brand", async (brandSlug: string, locale: CatalogLocale) => {
  const brands = await prisma.brand.findMany({ select: { id: true, name: true } });
  const brand = brands.find((entry) => slugify(entry.name) === brandSlug);
  if (!brand) return null;

  const [models, types] = await Promise.all([
    prisma.carModel.findMany({
      where: { brandId: brand.id },
      include: {
        fitments: {
          select: {
            yearStart: true,
            yearEnd: true,
            yearOpenEnded: true,
            productFitments: { select: { productId: true } },
          },
        },
      },
      orderBy: { name: "asc" },
    }),
    prisma.$queryRaw<{ name: string; products: number }[]>`
      SELECT t.name, COUNT(DISTINCT p.id)::int AS products
      FROM "ProductType" t
      JOIN "Product" p ON p."typeId" = t.id
      JOIN "ProductFitment" pf ON pf."productId" = p.id
      JOIN "VehicleFitment" vf ON vf.id = pf."fitmentId"
      JOIN "CarModel" cm ON cm.id = vf."carModelId"
      WHERE cm."brandId" = ${brand.id}
      GROUP BY t.name
      ORDER BY products DESC, t.name ASC
    `,
  ]);

  const entries: BrandModel[] = models
    .map((model) => {
      const productCount = new Set(
        model.fitments.flatMap((fitment) => fitment.productFitments.map((entry) => entry.productId)),
      ).size;
      const starts = model.fitments
        .map((fitment) => fitment.yearStart)
        .filter((year): year is number => year != null);
      const ends = model.fitments
        .map((fitment) => fitment.yearEnd)
        .filter((year): year is number => year != null);
      const open = model.fitments.some((fitment) => fitment.yearOpenEnded);
      let years: string | null = null;
      if (starts.length > 0) {
        const from = Math.min(...starts);
        const copy = catalogCopy(locale).common;
        const to = open ? copy.present : ends.length > 0 ? String(Math.max(...ends)) : null;
        years = to ? `${from} – ${to}` : copy.fromYear(from);
      }
      return {
        id: model.id,
        // „Modelele” mărcii Universal sunt cuvinte („Ștergătoare”), nu nume de mașini.
        name:
          brandSlug === UNIVERSAL_BRAND && locale === "ru"
            ? translateCatalogText(displayName(model.name))
            : displayName(model.name),
        slug: slugify(model.name),
        productCount,
        years,
      };
    })
    .filter((entry) => entry.productCount > 0)
    .sort((a, b) => b.productCount - a.productCount || a.name.localeCompare(b.name));

  // O marcă fără piese nu are pagină.
  if (entries.length === 0) return null;
  return {
    name: displayName(brand.name),
    slug: brandSlug,
    models: entries,
    /** O piesă are o singură categorie, deci suma nu numără nimic de două ori. */
    productCount: types.reduce((sum, type) => sum + type.products, 0),
    /** Categoriile din baza de date, cele cu mai multe piese primele. */
    types: types.map((type) => type.name),
  };
});

export type PublicProduct = {
  id: string;
  code: string | null;
  description: string;
  isLocal: boolean;
  /** Prețul de vânzare pe bucată, în lei; null = nu se afișează. */
  priceLei: number | null;
};

type LocalizablePublicProductRow = {
  id: string;
  externalCode: string | null;
  description: string;
  descriptionRu: string | null;
  isLocal: boolean;
  salePriceLei: { toString(): string } | null;
};

/** Vitrina e doar catalog, fără prețuri. `true` le afișează din nou peste tot. */
export const SHOW_PRICES: boolean = false;

function publicPrice(value: { toString(): string } | null) {
  if (!SHOW_PRICES) return null;
  const price = Number(value ?? 0);
  return price > 0 ? price : null;
}

export function localizePublicProduct(
  product: LocalizablePublicProductRow,
  locale: CatalogLocale,
): PublicProduct {
  return {
    id: product.id,
    code: product.externalCode,
    description: partTitle(localizedValue(locale, product.description, product.descriptionRu), locale),
    isLocal: product.isLocal,
    priceLei: publicPrice(product.salePriceLei),
  };
}

type YearRange = { yearStart: number | null; yearEnd: number | null; yearOpenEnded: boolean };

/** „1995 – 2006”, „din 2003”, sau null când anii nu sunt trecuți. */
export function yearsOf({ yearStart, yearEnd, yearOpenEnded }: YearRange, locale: CatalogLocale) {
  if (yearStart == null) return null;
  const copy = catalogCopy(locale).common;
  const to = yearOpenEnded ? copy.present : yearEnd;
  return to != null ? `${yearStart} – ${to}` : copy.fromYear(yearStart);
}

/** `years` apare doar când piesa merge pe o parte din anii modelului; altfel scrie deja în titlu. */
export type ModelPart = PublicProduct & { years: string | null };
export type ModelTypeGroup = { name: string; sourceName: string; slug: string; products: ModelPart[] };

export const getModelData = catalogQuery(
  "model",
  async (brandSlug: string, modelSlug: string, locale: CatalogLocale) => {
    const brand = await getBrandData(brandSlug, locale);
    if (!brand) return null;
    const modelEntry = brand.models.find((model) => model.slug === modelSlug);
    if (!modelEntry) return null;

    const products = await prisma.product.findMany({
      where: {
        OR: [
          { fitment: { carModelId: modelEntry.id } },
          { productFitments: { some: { fitment: { carModelId: modelEntry.id } } } },
        ],
      },
      include: { type: true, fitment: true, productFitments: { include: { fitment: true } } },
      orderBy: [{ type: { name: "asc" } }, { description: "asc" }],
    });

    const groups = new Map<string, ModelTypeGroup>();
    for (const product of products) {
      const key = product.type.name;
      if (!groups.has(key)) {
        groups.set(key, {
          name: localizedValue(locale, key, product.type.nameRu),
          sourceName: key,
          slug: slugify(key),
          products: [],
        });
      }
      const selectedFitment =
        product.productFitments.find((entry) => entry.fitment.carModelId === modelEntry.id)
          ?.fitment ?? product.fitment;
      const years = yearsOf(selectedFitment, locale);
      groups.get(key)!.products.push({
        ...localizePublicProduct(product, locale),
        years: years === modelEntry.years ? null : years,
      });
    }

    return {
      brand: { name: brand.name, slug: brandSlug },
      model: { name: modelEntry.name, slug: modelSlug, years: modelEntry.years },
      productCount: products.length,
      groups: [...groups.values()].sort(
        (a, b) => b.products.length - a.products.length,
      ),
    };
  },
);

/** Doar cuvintele: „bază medie; 1950mm” din note e același lucru cu „bază medie, 1950mm” din titlu. */
const words = (text: string) => fold(text).replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** Câte „alte piese” stau sub o piesă: un rând pe calculator. */
const RELATED = 4;

export type ProductDetails = {
  id: string;
  code: string | null;
  description: string;
  notes: string | null;
  isLocal: boolean;
  type: string;
  typeSource: string;
  /** Toate mașinile pe care se potrivește, prima e cea principală; goală la piesele universale. */
  cars: { name: string; years: string | null; brandSlug: string; modelSlug: string }[];
  priceLei: number | null;
  /** Prețul pentru stânga + dreapta, când există și partea cealaltă. */
  pairPriceLei: number | null;
  years: string | null;
  brand: { name: string; slug: string };
  model: { name: string; slug: string };
  related: (PublicProduct & { type: string })[];
};

export const getProductDetails = catalogQuery(
  // Cheie nouă la fiecare schimbare de formă: o citire veche din cache ar strica pagina.
  "product-cars",
  async (id: string, locale: CatalogLocale): Promise<ProductDetails | null> => {
    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        type: true,
        fitment: { include: { carModel: { include: { brand: true } } } },
        productFitments: {
          include: { fitment: { include: { carModel: { include: { brand: true } } } } },
        },
      },
    });
    if (!product) return null;

    const fitment = product.fitment;
    const carModel = fitment.carModel;
    const years = yearsOf(fitment, locale);
    const cars = new Map(
      [fitment, ...product.productFitments.map((entry) => entry.fitment)].flatMap((entry) => {
        const { brand, name } = entry.carModel;
        const brandSlug = slugify(brand.name);
        const car = carName({ name: displayName(brand.name), slug: brandSlug }, { name: displayName(name) });
        const years = yearsOf(entry, locale);
        return car ? [[`${car}, ${years}`, { name: car, years, brandSlug, modelSlug: slugify(name) }] as const] : [];
      }),
    );

    const otherSide = (
      await prisma.product.findMany({
        where: { id: { not: product.id }, fitmentId: product.fitmentId, typeId: product.typeId },
        select: { externalCode: true, description: true, salePriceLei: true },
      })
    ).find((entry) => isOtherSide(product, entry));
    const priceLei = publicPrice(product.salePriceLei);
    const otherPrice = publicPrice(otherSide?.salePriceLei ?? null);

    const description = partTitle(
      localizedValue(locale, product.description, product.descriptionRu),
      locale,
    );
    // Notele repetă de obicei denumirea; rămân doar cele care spun ceva nou.
    const notes = partTitle(
      (locale === "ru" && product.notesRu?.trim()) || product.notes || "",
      locale,
    );

    const sameType = await prisma.product.findMany({
      where: {
        id: { not: product.id },
        OR: [
          { fitment: { carModelId: carModel.id } },
          { productFitments: { some: { fitment: { carModelId: carModel.id } } } },
        ],
        typeId: product.typeId,
      },
      include: { type: true, fitment: true },
      orderBy: { description: "asc" },
      take: RELATED,
    });
    const fill =
      sameType.length < RELATED
        ? await prisma.product.findMany({
            where: {
              id: { notIn: [product.id, ...sameType.map((entry) => entry.id)] },
              OR: [
                { fitment: { carModelId: carModel.id } },
                { productFitments: { some: { fitment: { carModelId: carModel.id } } } },
              ],
            },
            include: { type: true, fitment: true },
            orderBy: { description: "asc" },
            take: RELATED - sameType.length,
          })
        : [];
    const related = [...sameType, ...fill];

    return {
      id: product.id,
      code: product.externalCode,
      description,
      notes: notes && !words(description).includes(words(notes)) ? notes : null,
      priceLei,
      pairPriceLei: priceLei != null && otherPrice != null ? priceLei + otherPrice : null,
      isLocal: product.isLocal,
      type: localizedValue(locale, product.type.name, product.type.nameRu),
      typeSource: product.type.name,
      cars: [...cars.values()],
      years,
      brand: { name: displayName(carModel.brand.name), slug: slugify(carModel.brand.name) },
      model: { name: displayName(carModel.name), slug: slugify(carModel.name) },
      related: related.map((entry) => ({
        ...localizePublicProduct(entry, locale),
        type: localizedValue(locale, entry.type.name, entry.type.nameRu),
      })),
    };
  },
);

export type TypeBrand = { name: string; slug: string; count: number; models: { name: string; slug: string }[] };

/** Câteva piese din fiecare categorie, din care pagina alege poza ei. */
export const getTypeSamples = catalogQuery("type-samples", async () => {
  const rows = await prisma.product.findMany({
    select: { id: true, externalCode: true, type: { select: { name: true } } },
    orderBy: { description: "asc" },
  });
  const samples: Record<string, { id: string; code: string | null }[]> = {};
  for (const { id, externalCode, type } of rows) (samples[type.name] ??= []).push({ id, code: externalCode });
  return samples;
});

/** O categorie: mașinile pentru care avem piese de felul ei, cele cu mai multe piese primele. */
export const getTypeData = catalogQuery("type", async (typeSlug: string, locale: CatalogLocale) => {
  const type = (await getShowroomData(locale)).types.find((entry) => entry.slug === typeSlug);
  if (!type) return null;

  const rows = await prisma.$queryRaw<{ brand: string; model: string; parts: string[] }[]>`
    SELECT b.name AS brand, cm.name AS model, ARRAY_AGG(DISTINCT p.id) AS parts
    FROM "ProductType" t
    JOIN "Product" p ON p."typeId" = t.id
    JOIN "ProductFitment" pf ON pf."productId" = p.id
    JOIN "VehicleFitment" vf ON vf.id = pf."fitmentId"
    JOIN "CarModel" cm ON cm.id = vf."carModelId"
    JOIN "Brand" b ON b.id = cm."brandId"
    WHERE t.name = ${type.sourceName}
    GROUP BY b.name, cm.name
    ORDER BY SUM(COUNT(DISTINCT p.id)) OVER (PARTITION BY b.name) DESC, b.name ASC,
      COUNT(DISTINCT p.id) DESC, cm.name ASC
  `;
  const brands = [...new Set(rows.map((row) => row.brand))].map((brand): TypeBrand => {
    const models = rows.filter((row) => row.brand === brand);
    return {
      name: displayName(brand),
      slug: slugify(brand),
      // O piesă merge uneori la mai multe modele ale mărcii: se numără o singură dată.
      count: new Set(models.flatMap((row) => row.parts)).size,
      models: models.map((row) => ({ name: displayName(row.model), slug: slugify(row.model) })),
    };
  });

  // Puține piese sau o singură marcă: nu e ce alege, deci pagina arată direct piesele.
  const products =
    type.count > LIST_LIMIT && brands.length > 1
      ? []
      : await prisma.product.findMany({
          where: { type: { name: type.sourceName } },
          include: { type: true, fitment: { include: { carModel: { include: { brand: true } } } } },
          orderBy: { description: "asc" },
        });
  return { ...type, brands, parts: products.map((row) => searchHit(row, locale)) };
});

export type SearchHit = PublicProduct & {
  type: string;
  brand: string;
  brandSlug: string;
  model: string;
  modelSlug: string;
};

type HitRow = LocalizablePublicProductRow & {
  type: { name: string; nameRu: string | null };
  fitment: { carModel: { name: string; brand: { name: string } } };
};

/** O piesă cu mașina ei principală, pentru listele amestecate: căutare, categorie. */
function searchHit(product: HitRow, locale: CatalogLocale): SearchHit {
  const { carModel } = product.fitment;
  return {
    ...localizePublicProduct(product, locale),
    type: localizedValue(locale, product.type.name, product.type.nameRu),
    brand: displayName(carModel.brand.name),
    brandSlug: slugify(carModel.brand.name),
    model: displayName(carModel.name),
    modelSlug: slugify(carModel.name),
  };
}

// ponytail: indexul stă în memoria procesului, deci o piesă nouă apare în căutare
// în cel mult 5 minute; peste ~20.000 de piese, trece pe unaccent + pg_trgm.
const SEARCH_INDEX_TTL_MS = 5 * 60 * 1000;
type SearchIndex = { id: string; entry: SearchEntry }[];
let searchIndex: { expires: number; rows: Promise<SearchIndex> } | null = null;

function getSearchIndex(): Promise<SearchIndex> {
  if (!searchIndex || searchIndex.expires < Date.now()) {
    const rows = loadSearchIndex();
    const current = { expires: Date.now() + SEARCH_INDEX_TTL_MS, rows };
    searchIndex = current;
    // O citire eșuată nu rămâne în memorie: următoarea căutare încearcă din nou.
    rows.catch(() => {
      if (searchIndex === current) searchIndex = null;
    });
  }
  return searchIndex.rows;
}

async function loadSearchIndex(): Promise<SearchIndex> {
  const [photoOf, products, fitments] = await Promise.all([
    getPhotoOf(),
    prisma.product.findMany({
      select: {
        id: true,
        description: true,
        descriptionRu: true,
        externalCode: true,
        fitmentId: true,
        type: { select: { name: true, nameRu: true } },
        productFitments: { select: { fitmentId: true } },
      },
      orderBy: { description: "asc" },
    }),
    prisma.vehicleFitment.findMany({
      select: {
        id: true,
        label: true,
        labelRu: true,
        yearStart: true,
        yearEnd: true,
        yearOpenEnded: true,
        carModel: { select: { name: true, brand: { select: { name: true } } } },
      },
    }),
  ]);
  const byId = new Map(fitments.map((fitment) => [fitment.id, fitment]));
  // Căutarea arată primele 80 de potriviri: cele cu poză să fie printre ele.
  products.sort(photosFirst(({ id, externalCode }) => photoOf({ id, code: externalCode })));
  return products.map((product) => {
    const cars = [product.fitmentId, ...product.productFitments.map((entry) => entry.fitmentId)]
      .map((id) => byId.get(id))
      .filter((fitment) => fitment != null);
    const text = [
      product.description,
      product.descriptionRu ?? "",
      product.type.name,
      product.type.nameRu ?? "",
      ...cars.flatMap((car) => [car.label, car.labelRu ?? "", car.carModel.name, car.carModel.brand.name]),
    ];
    return { id: product.id, entry: searchEntry(text, [product.externalCode], cars) };
  });
}

export async function searchPublicProducts(
  query: string,
  locale: CatalogLocale = "ro",
): Promise<SearchHit[]> {
  const matches = buildMatcher(query);
  if (!matches) return [];
  const ids = (await getSearchIndex())
    .filter(({ entry }) => matches(entry))
    .slice(0, 80)
    .map(({ id }) => id);
  if (ids.length === 0) return [];
  const products = await prisma.product.findMany({
    where: { id: { in: ids } },
    include: { type: true, fitment: { include: { carModel: { include: { brand: true } } } } },
  });
  products.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  return products.map((product) => searchHit(product, locale));
}
