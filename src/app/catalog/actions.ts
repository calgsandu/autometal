"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath, updateTag } from "next/cache";
import { requireCurrentAppUser } from "@/lib/auth/access";
import { canWriteCatalog } from "@/lib/roles";
import { actionErrorMessage } from "@/lib/action-error";
import { prisma } from "@/lib/prisma";
import { lockRow } from "@/lib/lock-row";
import { PHOTOS_TAG, removePhoto, savePhoto } from "@/lib/vitrina/photos";
import { revalidateVitrina } from "@/lib/vitrina/revalidate";
import { logAudit, logAuditRequired } from "@/lib/audit";
import { computeSalePrice } from "@/lib/catalog/pricing";
import { recordPriceChange } from "@/lib/catalog/price-history";
import { productLabelInclude } from "@/lib/catalog/product-include";
import {
  toProductSearchResult,
  type ProductSearchResult,
} from "@/lib/catalog/product-search";
import {
  parseExtraFitments,
  type ExtraFitmentInput,
} from "@/lib/catalog/extra-fitments";
import {
  calculateWarehouseStockTotal,
  parseWarehouseStockAssignments,
  type WarehouseStockAssignment,
} from "@/lib/catalog/warehouse-stock";
import {
  readStockReason,
  recordProductStockChanges,
  stockChanges,
} from "@/lib/catalog/product-stock-documents";
import { countOf } from "@/app/crm/_components/format";

export type CatalogActionState = {
  ok: boolean;
  message: string;
  /**
   * Produsul tocmai creat, în FORMA pe care o consumă căutarea din operațiuni.
   * Dat doar la creare, ca dialogul din care s-a plecat (recepție, vânzare...)
   * să-l poată pune înapoi, selectat, pe rândul în lucru.
   */
  created?: ProductSearchResult;
};

const INITIAL_ERROR: CatalogActionState = {
  ok: false,
  message: "Nu s-a putut salva produsul.",
};

export async function createProductAction(
  _state: CatalogActionState,
  formData: FormData,
): Promise<CatalogActionState> {
  try {
    const user = await requireCatalogWrite();
    const input = await parseProductForm(formData);
    const warehouseAssignments = await parseWarehouseAssignments(formData);
    const stockReason = readStockReason(formData.get("stockReason"));
    // Validat înainte de orice scriere: stocul pus pe un produs nou e inventar sau marfă adusă.
    const changes = stockChanges(new Map(), warehouseAssignments, stockReason);
    const fitment = await findOrCreateFitment(input);
    const fitmentIds = await resolveFitmentIds(fitment.id, input.extraFitments);
    const type = await findOrCreateType(input.typeId, input.newTypeName);
    let createdId = "";

    await prisma.$transaction(async (tx) => {
      const created = await tx.product.create({
        data: {
          importKey: `manual:${randomUUID()}`,
          source: "MANUAL",
          manuallyEdited: true,
          sourceRow: 0,
          sourceItem: null,
          externalCode: input.externalCode,
          alternativeCode: input.alternativeCode,
          description: input.description,
          descriptionRu: input.descriptionRu,
          isLocal: input.isLocal,
          notes: input.notes,
          notesRu: input.notesRu,
          stock: 0,
          minStock: input.minStock,
          priceEuro: input.priceEuro,
          costLei: input.costLei,
          salePriceLei: input.salePriceLei,
          fitmentId: fitment.id,
          typeId: type.id,
        },
      });
      createdId = created.id;
      await tx.productFitment.createMany({
        data: fitmentIds.map((fitmentId) => ({ productId: created.id, fitmentId })),
        skipDuplicates: true,
      });
      const after = await saveWarehouseStocks(tx, created.id, warehouseAssignments);
      await recordProductStockChanges(tx, user, {
        productId: created.id,
        reason: stockReason,
        changes,
        costLei: input.costLei,
        documentId: readString(formData, "stockDocumentId") || null,
        partnerId: readString(formData, "stockPartnerId") || null,
      });

      await logAuditRequired(tx, user, {
        action: "CREATE",
        entity: "Product",
        entityId: created.id,
        summary: `Produs adăugat: ${created.externalCode ? `${created.externalCode} · ` : ""}${created.description}`,
        details: {
          after: productAuditSnapshot(after.product),
          warehouseStocks: after.rows,
        },
      });
    });

    revalidatePath("/crm", "layout");
    revalidateVitrina();
    return {
      ok: true,
      message: "Produsul a fost adăugat.",
      created: await productSearchResult(createdId),
    };
  } catch (error) {
    return toActionError(error);
  }
}

/**
 * Eticheta cere tipul + toate compatibilitățile, iar stocul îl scrie
 * `saveWarehouseStocks` în tranzacție — deci produsul se recitește DUPĂ ea.
 * O interogare în plus, doar la creare.
 */
async function productSearchResult(id: string) {
  const product = await prisma.product.findUnique({
    where: { id },
    include: productLabelInclude,
  });

  return product ? toProductSearchResult(product) : undefined;
}

export async function updateProductAction(
  _state: CatalogActionState,
  formData: FormData,
): Promise<CatalogActionState> {
  try {
    const user = await requireCatalogWrite();
    const productId = readString(formData, "productId");

    if (!productId) {
      throw new Error("Lipsește produsul pentru editare.");
    }

    const input = await parseProductForm(formData);
    const warehouseAssignments = await parseWarehouseAssignments(formData);
    const stockReason = readStockReason(formData.get("stockReason"));
    const fitment = await findOrCreateFitment(input);
    const fitmentIds = await resolveFitmentIds(fitment.id, input.extraFitments);
    const type = await findOrCreateType(input.typeId, input.newTypeName);

    await prisma.$transaction(async (tx) => {
      // Stocul din formular se scrie peste cel din bază: o vânzare care intră în
      // același moment așteaptă, altfel ar dispărea.
      await tx.$queryRaw`
        SELECT id FROM "WarehouseStock" WHERE "productId" = ${productId} ORDER BY id FOR UPDATE`;
      const before = await tx.product.findUnique({
        where: { id: productId },
        include: { warehouseStocks: { include: { warehouse: { select: { name: true } } } } },
      });
      if (!before) throw new Error("Produsul nu există.");
      const changes = stockChanges(
        new Map(before.warehouseStocks.map((row) => [row.warehouseId, row.quantity])),
        warehouseAssignments,
        stockReason,
      );

      const updated = await tx.product.update({
        where: { id: productId },
        data: {
          manuallyEdited: true,
          externalCode: input.externalCode,
          alternativeCode: input.alternativeCode,
          description: input.description,
          descriptionRu: input.descriptionRu,
          notes: input.notes,
          notesRu: input.notesRu,
          isLocal: input.isLocal,
          minStock: input.minStock,
          priceEuro: input.priceEuro,
          costLei: input.costLei,
          salePriceLei: input.salePriceLei,
          fitmentId: fitment.id,
          typeId: type.id,
        },
      });
      // Setul din formular e sursa adevărului: ce s-a scos din listă dispare.
      await tx.productFitment.deleteMany({
        where: { productId, fitmentId: { notIn: fitmentIds } },
      });
      await tx.productFitment.createMany({
        data: fitmentIds.map((fitmentId) => ({ productId, fitmentId })),
        skipDuplicates: true,
      });
      const after = await saveWarehouseStocks(tx, productId, warehouseAssignments);
      await recordProductStockChanges(tx, user, {
        productId,
        reason: stockReason,
        changes,
        costLei: input.costLei,
        documentId: readString(formData, "stockDocumentId") || null,
        partnerId: readString(formData, "stockPartnerId") || null,
      });
      await recordPriceChange(tx, productId, before, updated, user);

      await logAuditRequired(tx, user, {
        action: "UPDATE",
        entity: "Product",
        entityId: productId,
        summary: `Produs editat: ${updated.externalCode ? `${updated.externalCode} · ` : ""}${updated.description}`,
        details: {
          before: productAuditSnapshot(before),
          beforeWarehouseStocks: before.warehouseStocks.map((row) => ({
            warehouse: row.warehouse.name,
            quantity: row.quantity,
          })),
          after: productAuditSnapshot(after.product),
          afterWarehouseStocks: after.rows,
        },
      });
    });

    revalidatePath("/crm", "layout");
    revalidateVitrina();
    return { ok: true, message: "Produsul a fost salvat." };
  } catch (error) {
    return toActionError(error);
  }
}

export async function deleteProductAction(
  _state: CatalogActionState,
  formData: FormData,
): Promise<CatalogActionState> {
  try {
    const user = await requireCatalogWrite();
    const productId = readString(formData, "productId");
    if (!productId) throw new Error("Lipsește produsul pentru ștergere.");

    const deleted = await prisma.$transaction(async (tx) => {
      await lockRow(tx, "Product", productId);
      const [lines, accountLines, restockTasks, activeStocks] = await Promise.all([
        tx.stockDocumentLine.count({ where: { productId } }),
        tx.paymentAccountLine.count({ where: { productId } }),
        tx.restockTask.count({ where: { productId } }),
        tx.warehouseStock.count({ where: { productId, quantity: { not: 0 } } }),
      ]);
      if (lines > 0) {
        throw new Error(`Produsul apare în ${countOf(lines, "un rând", "rânduri")} din documentele de stoc și nu poate fi șters.`);
      }
      if (accountLines > 0) {
        throw new Error(`Produsul apare în ${accountLines} conturi de plată și nu poate fi șters.`);
      }
      if (restockTasks > 0) {
        throw new Error("Produsul este pe lista „De adus” și nu poate fi șters.");
      }
      if (activeStocks > 0) {
        throw new Error("Produsul are stoc nenul într-un depozit și nu poate fi șters.");
      }

      // WarehouseStock rows cascade-delete with the product.
      return tx.product.delete({ where: { id: productId } });
    });

    await logAudit(prisma, user, {
      action: "DELETE",
      entity: "Product",
      entityId: productId,
      summary: `Produs șters: ${deleted.externalCode ? `${deleted.externalCode} · ` : ""}${deleted.description}`,
      details: { deleted: productAuditSnapshot(deleted) },
    });

    // Fără produs, poza lui n-ar mai fi văzută de nimeni; ștergerea ei nu blochează.
    await removePhoto(productId).catch(() => {});
    updateTag(PHOTOS_TAG);

    revalidatePath("/crm", "layout");
    revalidateVitrina();
    return { ok: true, message: "Produsul a fost șters." };
  } catch (error) {
    return toActionError(error);
  }
}

// Browserul trimite deja poza micșorată (vezi `product-photo.tsx`), de obicei sub 500 KB.
const MAX_PHOTO_BYTES = 3 * 1024 * 1024;

export async function saveProductPhotoAction(formData: FormData): Promise<CatalogActionState> {
  try {
    const user = await requireCatalogWrite();
    const photo = formData.get("photo");
    if (!(photo instanceof File) || !(await isJpeg(photo))) {
      throw new Error("Fișierul ales nu e o poză.");
    }
    if (photo.size > MAX_PHOTO_BYTES) throw new Error("Poza e prea mare.");
    const product = await findPhotoProduct(formData);

    await savePhoto(product.id, photo);
    await photoChanged(user, product, "Poză încărcată");
    return { ok: true, message: "Poza a fost salvată. Apare deja pe site." };
  } catch (error) {
    return toActionError(error);
  }
}

export async function removeProductPhotoAction(formData: FormData): Promise<CatalogActionState> {
  try {
    const user = await requireCatalogWrite();
    const product = await findPhotoProduct(formData);

    await removePhoto(product.id);
    await photoChanged(user, product, "Poză ștearsă");
    return { ok: true, message: "Poza a fost ștearsă." };
  } catch (error) {
    return toActionError(error);
  }
}

/** Primii octeți ai unui JPEG; numele și tipul declarate vin de la client. */
async function isJpeg(file: File) {
  const [a, b, c] = new Uint8Array(await file.slice(0, 3).arrayBuffer());
  return a === 0xff && b === 0xd8 && c === 0xff;
}

async function findPhotoProduct(formData: FormData) {
  const product = await prisma.product.findUnique({
    where: { id: readString(formData, "productId") },
    select: { id: true, externalCode: true, description: true },
  });
  if (!product) throw new Error("Produsul nu mai există.");
  return product;
}

async function photoChanged(
  user: Awaited<ReturnType<typeof requireCatalogWrite>>,
  product: Awaited<ReturnType<typeof findPhotoProduct>>,
  what: string,
) {
  await logAudit(prisma, user, {
    action: "UPDATE",
    entity: "Product",
    entityId: product.id,
    summary: `${what}: ${product.externalCode ? `${product.externalCode} · ` : ""}${product.description}`,
  });
  updateTag(PHOTOS_TAG);
  revalidatePath("/crm", "layout");
  revalidateVitrina();
}

async function parseWarehouseAssignments(formData: FormData) {
  const activeWarehouses = await prisma.warehouse.findMany({
    where: { active: true },
    select: { id: true },
    orderBy: [{ isDefault: "desc" }, { name: "asc" }],
  });

  return parseWarehouseStockAssignments(
    {
      warehouseIds: readStrings(formData, "warehouseId"),
      quantities: readStrings(formData, "warehouseQuantity"),
    },
    activeWarehouses,
  );
}

async function saveWarehouseStocks(
  tx: TransactionClient,
  productId: string,
  assignments: WarehouseStockAssignment[],
) {
  for (const assignment of assignments) {
    await tx.warehouseStock.upsert({
      where: {
        productId_warehouseId: {
          productId,
          warehouseId: assignment.warehouseId,
        },
      },
      create: {
        productId,
        warehouseId: assignment.warehouseId,
        quantity: assignment.quantity,
      },
      update: { quantity: assignment.quantity },
    });
  }

  const rows = await tx.warehouseStock.findMany({
    where: { productId },
    include: { warehouse: { select: { name: true } } },
    orderBy: { warehouse: { name: "asc" } },
  });
  const activeIds = new Set(assignments.map((assignment) => assignment.warehouseId));
  const preservedRows = rows.filter((row) => !activeIds.has(row.warehouseId));
  const total = calculateWarehouseStockTotal(assignments, preservedRows);
  const product = await tx.product.update({
    where: { id: productId },
    data: { stock: total, manuallyEdited: true },
  });

  return {
    product,
    rows: rows.map((row) => ({ warehouse: row.warehouse.name, quantity: row.quantity })),
  };
}

async function requireCatalogWrite() {
  const appUser = await requireCurrentAppUser();

  if (!canWriteCatalog(appUser.role)) {
    throw new Error("Nu ai drepturi pentru modificarea catalogului.");
  }
  return appUser;
}

function productAuditSnapshot(product: {
  externalCode: string | null;
  alternativeCode?: string | null;
  description: string;
  descriptionRu?: string | null;
  notes?: string | null;
  notesRu?: string | null;
  stock: number | null;
  priceEuro: { toString(): string } | number | null;
  costLei: { toString(): string } | number | null;
  salePriceLei: { toString(): string } | number | null;
}) {
  return {
    externalCode: product.externalCode,
    alternativeCode: product.alternativeCode ?? null,
    description: product.description,
    descriptionRu: product.descriptionRu ?? null,
    notes: product.notes ?? null,
    notesRu: product.notesRu ?? null,
    stock: product.stock,
    priceEuro: product.priceEuro != null ? Number(product.priceEuro) : null,
    costLei: product.costLei != null ? Number(product.costLei) : null,
    salePriceLei: product.salePriceLei != null ? Number(product.salePriceLei) : null,
  };
}

type TransactionClient = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

async function parseProductForm(formData: FormData) {
  const externalCode = readString(formData, "externalCode") || null;
  const alternativeCode = readString(formData, "alternativeCode") || null;
  const description = readString(formData, "description");
  const descriptionRu = readString(formData, "descriptionRu") || null;
  const notes = readString(formData, "notes") || null;
  const notesRu = readString(formData, "notesRu") || null;
  const brandId = readString(formData, "brandId");
  const modelId = readString(formData, "modelId");
  const typeId = readString(formData, "typeId");
  const newBrandName = normalizeCatalogName(readString(formData, "newBrandName"));
  const newModelName = normalizeCatalogName(readString(formData, "newModelName"));
  const newTypeName = normalizeCatalogName(readString(formData, "newTypeName"));
  const yearStart = readOptionalInteger(formData, "yearStart");
  const yearEnd = formData.get("yearOpenEnded")
    ? null
    : readOptionalInteger(formData, "yearEnd");
  const yearOpenEnded = Boolean(formData.get("yearOpenEnded"));
  const minStock = readOptionalInteger(formData, "minStock");
  const priceEuro = readOptionalDecimal(formData, "priceEuro");
  const costLei = readOptionalDecimal(formData, "costLei");
  const salePriceRaw = readOptionalDecimal(formData, "salePriceLei");
  // Default sale price = double the acquisition cost, rounded to the nearest 50.
  const salePriceLei = salePriceRaw ?? computeSalePrice(costLei);
  const isLocal = Boolean(formData.get("isLocal"));
  const extraFitments = parseExtraFitments(formData);

  if (!description) {
    throw new Error("Descrierea este obligatorie.");
  }

  if (!brandId && !newBrandName) {
    throw new Error("Alege un brand sau scrie unul nou.");
  }

  if (!modelId && !newModelName) {
    throw new Error("Alege un model sau scrie unul nou.");
  }

  if (!typeId && !newTypeName) {
    throw new Error("Alege un tip sau scrie unul nou.");
  }

  if (
    (yearStart !== null && (yearStart < 1900 || yearStart > 2100)) ||
    (yearEnd !== null && (yearEnd < 1900 || yearEnd > 2100))
  ) {
    throw new Error("Anul de fabricație trebuie să fie între 1900 și 2100.");
  }

  if (yearStart && yearEnd && yearStart > yearEnd) {
    throw new Error("Anul de început nu poate fi mai mare decât anul final.");
  }

  if (minStock !== null && minStock < 0) {
    throw new Error("Stocul minim nu poate fi negativ.");
  }

  if (
    (priceEuro !== null && priceEuro < 0) ||
    (costLei !== null && costLei < 0) ||
    (salePriceRaw !== null && salePriceRaw < 0)
  ) {
    throw new Error("Prețurile și costul nu pot fi negative.");
  }

  return {
    externalCode,
    alternativeCode,
    description,
    descriptionRu,
    notes,
    notesRu,
    isLocal,
    brandId,
    modelId,
    typeId,
    newBrandName,
    newModelName,
    newTypeName,
    yearStart,
    yearEnd,
    yearOpenEnded,
    salePriceLei,
    minStock,
    priceEuro,
    costLei,
    extraFitments,
  };
}

/** Fitmentul unei compatibilități suplimentare: model existent + ani. */
async function findOrCreateExtraFitment(extra: ExtraFitmentInput) {
  const model = await prisma.carModel.findUnique({
    where: { id: extra.modelId },
    include: { brand: true },
  });
  if (!model) throw new Error("Modelul ales pentru compatibilitate nu există.");

  const existing = await prisma.vehicleFitment.findFirst({
    where: {
      carModelId: model.id,
      yearStart: extra.yearStart,
      yearEnd: extra.yearEnd,
      yearOpenEnded: extra.yearOpenEnded,
    },
    orderBy: { createdAt: "asc" },
  });
  if (existing) return existing;

  const label = buildFitmentLabel(
    model.brand.name,
    model.name,
    extra.yearStart,
    extra.yearEnd,
    extra.yearOpenEnded,
  );

  return prisma.vehicleFitment.upsert({
    where: { carModelId_label: { carModelId: model.id, label } },
    create: {
      carModelId: model.id,
      label,
      yearStart: extra.yearStart,
      yearEnd: extra.yearEnd,
      yearOpenEnded: extra.yearOpenEnded,
    },
    update: {},
  });
}

/** Toate fitmenturile produsului = principalul + cele suplimentare, deduplicate. */
async function resolveFitmentIds(
  primaryFitmentId: string,
  extras: ExtraFitmentInput[],
) {
  const ids = new Set([primaryFitmentId]);
  for (const extra of extras) {
    const fitment = await findOrCreateExtraFitment(extra);
    ids.add(fitment.id);
  }
  return [...ids];
}

async function findOrCreateFitment(input: Awaited<ReturnType<typeof parseProductForm>>) {
  const brand = await findOrCreateBrand(input.brandId, input.newBrandName);
  const model = await findOrCreateModel(brand.id, input.modelId, input.newModelName);
  const label = buildFitmentLabel(
    brand.name,
    model.name,
    input.yearStart,
    input.yearEnd,
    input.yearOpenEnded,
  );

  // Match on model + years, not label: imported fitments use another label
  // format ("MB SPRINTER /95-06/") and matching on label duplicated them.
  const existing = await prisma.vehicleFitment.findFirst({
    where: {
      carModelId: model.id,
      yearStart: input.yearStart,
      yearEnd: input.yearEnd,
      yearOpenEnded: input.yearOpenEnded,
    },
    orderBy: { createdAt: "asc" },
  });
  if (existing) return existing;

  return prisma.vehicleFitment.upsert({
    where: {
      carModelId_label: {
        carModelId: model.id,
        label,
      },
    },
    create: {
      carModelId: model.id,
      label,
      yearStart: input.yearStart,
      yearEnd: input.yearEnd,
      yearOpenEnded: input.yearOpenEnded,
    },
    update: {
      yearStart: input.yearStart,
      yearEnd: input.yearEnd,
      yearOpenEnded: input.yearOpenEnded,
    },
  });
}

async function findOrCreateBrand(id: string, newName: string) {
  if (newName) {
    const existing = await prisma.brand.findFirst({
      where: { name: { equals: newName, mode: "insensitive" } },
    });

    return existing ?? prisma.brand.create({ data: { name: newName } });
  }

  const brand = await prisma.brand.findUnique({ where: { id } });

  if (!brand) {
    throw new Error("Brandul ales nu există.");
  }

  return brand;
}

async function findOrCreateModel(brandId: string, id: string, newName: string) {
  if (newName) {
    const existing = await prisma.carModel.findFirst({
      where: {
        brandId,
        name: { equals: newName, mode: "insensitive" },
      },
    });

    return existing ?? prisma.carModel.create({ data: { brandId, name: newName } });
  }

  const model = await prisma.carModel.findUnique({ where: { id } });

  if (!model || model.brandId !== brandId) {
    throw new Error("Modelul ales nu există pentru brandul selectat.");
  }

  return model;
}

async function findOrCreateType(id: string, newName: string) {
  if (newName) {
    const existing = await prisma.productType.findFirst({
      where: { name: { equals: newName, mode: "insensitive" } },
    });

    return existing ?? prisma.productType.create({ data: { name: newName } });
  }

  const type = await prisma.productType.findUnique({ where: { id } });

  if (!type) {
    throw new Error("Tipul ales nu există.");
  }

  return type;
}

function buildFitmentLabel(
  brandName: string,
  modelName: string,
  yearStart: number | null,
  yearEnd: number | null,
  yearOpenEnded: boolean,
) {
  const years = formatYearLabel(yearStart, yearEnd, yearOpenEnded);

  return [brandName, modelName, years].filter(Boolean).join(" ");
}

function formatYearLabel(
  yearStart: number | null,
  yearEnd: number | null,
  yearOpenEnded: boolean,
) {
  if (!yearStart && !yearEnd) {
    return "";
  }

  if (yearOpenEnded) {
    return `${yearStart ?? ""}+`;
  }

  return [yearStart, yearEnd].filter(Boolean).join("-");
}

function readString(formData: FormData, key: string) {
  const value = formData.get(key);

  return typeof value === "string" ? value.trim() : "";
}

function readStrings(formData: FormData, key: string) {
  return formData
    .getAll(key)
    .map((value) => (typeof value === "string" ? value.trim() : ""));
}

function readOptionalInteger(formData: FormData, key: string) {
  const value = readString(formData, key);

  if (!value) {
    return null;
  }

  const parsed = Number(value);

  if (!Number.isInteger(parsed)) {
    throw new Error(`Valoarea pentru ${key} trebuie să fie număr întreg.`);
  }

  return parsed;
}

function readOptionalDecimal(formData: FormData, key: string) {
  const value = readString(formData, key).replace(",", ".");

  if (!value) {
    return null;
  }

  const parsed = Number(value);

  if (!Number.isFinite(parsed)) {
    throw new Error(`Valoarea pentru ${key} trebuie să fie numerică.`);
  }

  return parsed;
}

function normalizeCatalogName(value: string) {
  return value.replace(/\s+/g, " ").trim().toUpperCase();
}

function toActionError(error: unknown): CatalogActionState {
  return { ok: false, message: actionErrorMessage(error, INITIAL_ERROR.message) };
}
