"use server";

import { revalidatePath } from "next/cache";
import { requireCurrentAppUser } from "@/lib/auth/access";
import { canWriteCatalog } from "@/lib/roles";
import { actionErrorMessage } from "@/lib/action-error";
import { prisma } from "@/lib/prisma";
import { lockRow } from "@/lib/lock-row";
import { revalidateVitrina } from "@/lib/vitrina/revalidate";
import { logAudit } from "@/lib/audit";
import {
  parseFitment,
  parseModel,
  parseName,
  parseTranslatedName,
  parseWarehouse,
} from "@/lib/admin/validate";
import { countOf } from "@/app/crm/_components/format";

export type AdminActionState = {
  ok: boolean;
  message: string;
  /**
   * Entitatea tocmai creată. Dată doar la creare, ca selectul din care s-a
   * plecat s-o poată alege pe loc: lanțul brand → model → compatibilitate se
   * parcurge fără să părăsești formularul început.
   */
  created?: { id: string; name: string };
};

const FALLBACK: AdminActionState = { ok: false, message: "Operațiunea a eșuat." };

async function requireWrite() {
  const user = await requireCurrentAppUser();
  if (!canWriteCatalog(user.role)) {
    throw new Error("Nu ai drepturi pentru această operațiune.");
  }
  return user;
}

function fail(error: unknown): AdminActionState {
  return { ok: false, message: actionErrorMessage(error, FALLBACK.message) };
}

function id(formData: FormData) {
  const value = formData.get("id");
  return typeof value === "string" ? value.trim() : "";
}

function done(message: string, created?: { id: string; name: string }): AdminActionState {
  revalidatePath("/crm", "layout");
  revalidateVitrina();
  return { ok: true, message, created };
}

/* ---------------------------------- Brand --------------------------------- */

export async function createBrandAction(_s: AdminActionState, fd: FormData): Promise<AdminActionState> {
  try {
    const user = await requireWrite();
    const parsed = parseName(fd);
    if (!parsed.ok) throw new Error(parsed.message);
    if (await prisma.brand.findFirst({ where: { name: { equals: parsed.data.name, mode: "insensitive" } } }))
      throw new Error("Există deja un brand cu acest nume.");
    const brand = await prisma.brand.create({ data: parsed.data });
    await logAudit(prisma, user, {
      action: "CREATE",
      entity: "Brand",
      entityId: brand.id,
      summary: `Brand adăugat: ${brand.name}`,
    });
    return done("Brand adăugat.", { id: brand.id, name: brand.name });
  } catch (e) {
    return fail(e);
  }
}

export async function updateBrandAction(_s: AdminActionState, fd: FormData): Promise<AdminActionState> {
  try {
    const user = await requireWrite();
    const brandId = id(fd);
    const parsed = parseName(fd);
    if (!brandId) throw new Error("Brand lipsă.");
    if (!parsed.ok) throw new Error(parsed.message);
    if (await prisma.brand.findFirst({ where: { name: { equals: parsed.data.name, mode: "insensitive" }, NOT: { id: brandId } } }))
      throw new Error("Există deja un brand cu acest nume.");
    const brand = await prisma.brand.update({ where: { id: brandId }, data: parsed.data });
    await logAudit(prisma, user, {
      action: "UPDATE",
      entity: "Brand",
      entityId: brand.id,
      summary: `Brand actualizat: ${brand.name}`,
    });
    return done("Brand actualizat.");
  } catch (e) {
    return fail(e);
  }
}

export async function deleteBrandAction(_s: AdminActionState, fd: FormData): Promise<AdminActionState> {
  try {
    const user = await requireWrite();
    const brandId = id(fd);
    if (!brandId) throw new Error("Brand lipsă.");
    const deleted = await prisma.$transaction(async (tx) => {
      await lockRow(tx, "Brand", brandId);
      const models = await tx.carModel.count({ where: { brandId } });
      if (models > 0) throw new Error(`Brandul are ${countOf(models, "un model", "modele")} și nu poate fi șters.`);
      return tx.brand.delete({ where: { id: brandId } });
    });
    await logAudit(prisma, user, {
      action: "DELETE",
      entity: "Brand",
      entityId: brandId,
      summary: `Brand șters: ${deleted.name}`,
    });
    return done("Brand șters.");
  } catch (e) {
    return fail(e);
  }
}

/* ------------------------------- ProductType ------------------------------ */

export async function createTypeAction(_s: AdminActionState, fd: FormData): Promise<AdminActionState> {
  try {
    const user = await requireWrite();
    const parsed = parseTranslatedName(fd);
    if (!parsed.ok) throw new Error(parsed.message);
    if (await prisma.productType.findFirst({ where: { name: { equals: parsed.data.name, mode: "insensitive" } } }))
      throw new Error("Există deja un tip cu acest nume.");
    const type = await prisma.productType.create({ data: parsed.data });
    await logAudit(prisma, user, {
      action: "CREATE",
      entity: "ProductType",
      entityId: type.id,
      summary: `Tip piesă adăugat: ${type.name}`,
    });
    return done("Tip de produs adăugat.", { id: type.id, name: type.name });
  } catch (e) {
    return fail(e);
  }
}

export async function updateTypeAction(_s: AdminActionState, fd: FormData): Promise<AdminActionState> {
  try {
    const user = await requireWrite();
    const typeId = id(fd);
    const parsed = parseTranslatedName(fd);
    if (!typeId) throw new Error("Tip lipsă.");
    if (!parsed.ok) throw new Error(parsed.message);
    if (await prisma.productType.findFirst({ where: { name: { equals: parsed.data.name, mode: "insensitive" }, NOT: { id: typeId } } }))
      throw new Error("Există deja un tip cu acest nume.");
    const updated = await prisma.productType.update({ where: { id: typeId }, data: parsed.data });
    await logAudit(prisma, user, {
      action: "UPDATE",
      entity: "ProductType",
      entityId: updated.id,
      summary: `Tip piesă actualizat: ${updated.name}`,
    });
    return done("Tip de produs actualizat.");
  } catch (e) {
    return fail(e);
  }
}

export async function deleteTypeAction(_s: AdminActionState, fd: FormData): Promise<AdminActionState> {
  try {
    const user = await requireWrite();
    const typeId = id(fd);
    if (!typeId) throw new Error("Tip lipsă.");
    const products = await prisma.product.count({ where: { typeId } });
    if (products > 0) throw new Error(`Tipul are ${countOf(products, "un produs", "produse")} și nu poate fi șters.`);
    const deleted = await prisma.productType.delete({ where: { id: typeId } });
    await logAudit(prisma, user, {
      action: "DELETE",
      entity: "ProductType",
      entityId: typeId,
      summary: `Tip piesă șters: ${deleted.name}`,
    });
    return done("Tip de produs șters.");
  } catch (e) {
    return fail(e);
  }
}

/* --------------------------------- CarModel ------------------------------- */

export async function createModelAction(_s: AdminActionState, fd: FormData): Promise<AdminActionState> {
  try {
    const user = await requireWrite();
    const parsed = parseModel(fd);
    if (!parsed.ok) throw new Error(parsed.message);
    if (await prisma.carModel.findFirst({ where: { brandId: parsed.data.brandId, name: { equals: parsed.data.name, mode: "insensitive" } } }))
      throw new Error("Acest model există deja pentru brandul ales.");
    const model = await prisma.carModel.create({
      data: parsed.data,
      include: { brand: true },
    });
    await logAudit(prisma, user, {
      action: "CREATE",
      entity: "CarModel",
      entityId: model.id,
      summary: `Model auto adăugat: ${model.brand.name} ${model.name}`,
    });
    return done("Model adăugat.", {
      id: model.id,
      name: `${model.brand.name} ${model.name}`,
    });
  } catch (e) {
    return fail(e);
  }
}

export async function updateModelAction(_s: AdminActionState, fd: FormData): Promise<AdminActionState> {
  try {
    const user = await requireWrite();
    const modelId = id(fd);
    const parsed = parseModel(fd);
    if (!modelId) throw new Error("Model lipsă.");
    if (!parsed.ok) throw new Error(parsed.message);
    if (await prisma.carModel.findFirst({ where: { brandId: parsed.data.brandId, name: { equals: parsed.data.name, mode: "insensitive" }, NOT: { id: modelId } } }))
      throw new Error("Acest model există deja pentru brandul ales.");
    const updated = await prisma.carModel.update({
      where: { id: modelId },
      data: parsed.data,
      include: { brand: true },
    });
    await logAudit(prisma, user, {
      action: "UPDATE",
      entity: "CarModel",
      entityId: updated.id,
      summary: `Model auto actualizat: ${updated.brand.name} ${updated.name}`,
    });
    return done("Model actualizat.");
  } catch (e) {
    return fail(e);
  }
}

export async function deleteModelAction(_s: AdminActionState, fd: FormData): Promise<AdminActionState> {
  try {
    const user = await requireWrite();
    const modelId = id(fd);
    if (!modelId) throw new Error("Model lipsă.");
    const deleted = await prisma.$transaction(async (tx) => {
      await lockRow(tx, "CarModel", modelId);
      const fitments = await tx.vehicleFitment.count({ where: { carModelId: modelId } });
      if (fitments > 0) throw new Error(`Modelul are ${fitments} compatibilități și nu poate fi șters.`);
      return tx.carModel.delete({ where: { id: modelId }, include: { brand: true } });
    });
    await logAudit(prisma, user, {
      action: "DELETE",
      entity: "CarModel",
      entityId: modelId,
      summary: `Model auto șters: ${deleted.brand.name} ${deleted.name}`,
    });
    return done("Model șters.");
  } catch (e) {
    return fail(e);
  }
}

/* ------------------------------ VehicleFitment ---------------------------- */

export async function createFitmentAction(_s: AdminActionState, fd: FormData): Promise<AdminActionState> {
  try {
    const user = await requireWrite();
    const parsed = parseFitment(fd);
    if (!parsed.ok) throw new Error(parsed.message);
    if (await prisma.vehicleFitment.findFirst({ where: { carModelId: parsed.data.carModelId, label: { equals: parsed.data.label, mode: "insensitive" } } }))
      throw new Error("Această compatibilitate există deja pentru model.");
    const fitment = await prisma.vehicleFitment.create({ data: parsed.data });
    await logAudit(prisma, user, {
      action: "CREATE",
      entity: "VehicleFitment",
      entityId: fitment.id,
      summary: `Compatibilitate adăugată: ${fitment.label}`,
    });
    return done("Compatibilitate adăugată.", { id: fitment.id, name: fitment.label });
  } catch (e) {
    return fail(e);
  }
}

export async function updateFitmentAction(_s: AdminActionState, fd: FormData): Promise<AdminActionState> {
  try {
    const user = await requireWrite();
    const fitmentId = id(fd);
    const parsed = parseFitment(fd);
    if (!fitmentId) throw new Error("Compatibilitate lipsă.");
    if (!parsed.ok) throw new Error(parsed.message);
    if (await prisma.vehicleFitment.findFirst({ where: { carModelId: parsed.data.carModelId, label: { equals: parsed.data.label, mode: "insensitive" }, NOT: { id: fitmentId } } }))
      throw new Error("Această compatibilitate există deja pentru model.");
    const updated = await prisma.vehicleFitment.update({ where: { id: fitmentId }, data: parsed.data });
    await logAudit(prisma, user, {
      action: "UPDATE",
      entity: "VehicleFitment",
      entityId: updated.id,
      summary: `Compatibilitate actualizată: ${updated.label}`,
    });
    return done("Compatibilitate actualizată.");
  } catch (e) {
    return fail(e);
  }
}

export async function deleteFitmentAction(_s: AdminActionState, fd: FormData): Promise<AdminActionState> {
  try {
    const user = await requireWrite();
    const fitmentId = id(fd);
    if (!fitmentId) throw new Error("Compatibilitate lipsă.");
    const deleted = await prisma.$transaction(async (tx) => {
      await lockRow(tx, "VehicleFitment", fitmentId);
      const products = await tx.product.count({
        where: {
          OR: [{ fitmentId }, { productFitments: { some: { fitmentId } } }],
        },
      });
      if (products > 0) throw new Error(`Compatibilitatea are ${countOf(products, "un produs", "produse")} și nu poate fi ștearsă.`);
      return tx.vehicleFitment.delete({ where: { id: fitmentId } });
    });
    await logAudit(prisma, user, {
      action: "DELETE",
      entity: "VehicleFitment",
      entityId: fitmentId,
      summary: `Compatibilitate ștearsă: ${deleted.label}`,
    });
    return done("Compatibilitate ștearsă.");
  } catch (e) {
    return fail(e);
  }
}

/* -------------------------------- Warehouse ------------------------------- */

export async function createWarehouseAction(_s: AdminActionState, fd: FormData): Promise<AdminActionState> {
  try {
    const user = await requireWrite();
    const parsed = parseWarehouse(fd);
    if (!parsed.ok) throw new Error(parsed.message);
    if (parsed.data.isDefault && !parsed.data.active) {
      throw new Error("Depozitul implicit trebuie să fie activ.");
    }
    if (await prisma.warehouse.findFirst({ where: { name: { equals: parsed.data.name, mode: "insensitive" } } }))
      throw new Error("Există deja un depozit cu acest nume.");
    const created = await prisma.$transaction(async (tx) => {
      if (parsed.data.isDefault) await tx.warehouse.updateMany({ data: { isDefault: false } });
      return tx.warehouse.create({ data: parsed.data });
    });
    await logAudit(prisma, user, {
      action: "CREATE",
      entity: "Warehouse",
      entityId: created.id,
      summary: `Depozit adăugat: ${created.name}`,
    });
    return done("Depozit adăugat.");
  } catch (e) {
    return fail(e);
  }
}

export async function updateWarehouseAction(_s: AdminActionState, fd: FormData): Promise<AdminActionState> {
  try {
    const user = await requireWrite();
    const warehouseId = id(fd);
    const parsed = parseWarehouse(fd);
    if (!warehouseId) throw new Error("Depozit lipsă.");
    if (!parsed.ok) throw new Error(parsed.message);
    if (parsed.data.isDefault && !parsed.data.active) {
      throw new Error("Depozitul implicit trebuie să fie activ.");
    }
    const existing = await prisma.warehouse.findUnique({ where: { id: warehouseId } });
    if (!existing) throw new Error("Depozitul nu există.");
    if (existing.name === "Pavilion 110A" && (parsed.data.name !== "Pavilion 110A" || !parsed.data.active)) {
      throw new Error(
        "Depozitul „Pavilion 110A” este legat de fluxul automat „De adus” și nu poate fi redenumit sau dezactivat.",
      );
    }
    if (existing.isDefault && !parsed.data.isDefault) {
      const otherDefault = await prisma.warehouse.count({
        where: { isDefault: true, NOT: { id: warehouseId } },
      });
      if (otherDefault === 0) {
        throw new Error("Trebuie să existe un depozit implicit. Setează alt depozit ca implicit întâi.");
      }
    }
    if (await prisma.warehouse.findFirst({ where: { name: { equals: parsed.data.name, mode: "insensitive" }, NOT: { id: warehouseId } } }))
      throw new Error("Există deja un depozit cu acest nume.");
    await prisma.$transaction(async (tx) => {
      if (parsed.data.isDefault) await tx.warehouse.updateMany({ where: { NOT: { id: warehouseId } }, data: { isDefault: false } });
      await tx.warehouse.update({ where: { id: warehouseId }, data: parsed.data });
    });
    await logAudit(prisma, user, {
      action: "UPDATE",
      entity: "Warehouse",
      entityId: warehouseId,
      summary: `Depozit actualizat: ${parsed.data.name}`,
    });
    return done("Depozit actualizat.");
  } catch (e) {
    return fail(e);
  }
}

export async function deleteWarehouseAction(_s: AdminActionState, fd: FormData): Promise<AdminActionState> {
  try {
    const user = await requireWrite();
    const warehouseId = id(fd);
    if (!warehouseId) throw new Error("Depozit lipsă.");
    const existing = await prisma.warehouse.findUnique({ where: { id: warehouseId } });
    if (!existing) throw new Error("Depozitul nu există.");
    if (existing.isDefault) {
      throw new Error("Depozitul implicit nu poate fi șters.");
    }
    if (existing.name === "Pavilion 110A") {
      throw new Error("Depozitul „Pavilion 110A” nu poate fi șters.");
    }
    await prisma.$transaction(async (tx) => {
      await lockRow(tx, "Warehouse", warehouseId);
      // Rows with quantity 0 are just seeded placeholders — they don't block deletion.
      const [stocks, documents, paymentAccounts, restockTasks] = await Promise.all([
        tx.warehouseStock.count({ where: { warehouseId, quantity: { not: 0 } } }),
        tx.stockDocument.count({ where: { warehouseId } }),
        tx.paymentAccount.count({ where: { warehouseId } }),
        tx.restockTask.count({ where: { warehouseId } }),
      ]);
      if (stocks > 0 || documents > 0 || paymentAccounts > 0 || restockTasks > 0)
        throw new Error("Depozitul are stoc, documente sau conturi de plată legate și nu poate fi șters.");
      await tx.warehouseStock.deleteMany({ where: { warehouseId } });
      await tx.warehouse.delete({ where: { id: warehouseId } });
    });
    await logAudit(prisma, user, {
      action: "DELETE",
      entity: "Warehouse",
      entityId: warehouseId,
      summary: `Depozit șters: ${existing.name}`,
    });
    return done("Depozit șters.");
  } catch (e) {
    return fail(e);
  }
}
