"use server";

import { revalidatePath } from "next/cache";
import { requireCurrentAppUser } from "@/lib/auth/access";
import { canCreateSales, canWriteCatalog } from "@/lib/roles";
import { actionErrorMessage } from "@/lib/action-error";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { logAudit, logAuditRequired, type AuditActor } from "@/lib/audit";
import {
  NEXT_STATUS,
  STATUS_LABELS,
  parseExternalOrderStatus,
} from "@/lib/external-orders/status";
import { nextStockDocumentNumber } from "@/lib/operations/stock-mutations";
import { parseRequiredSalePaymentMethod } from "@/lib/operations/sale-payment-method";
import type { ExternalOrderStatus } from "@/generated/prisma/enums";

export type ExternalOrderActionState = {
  ok: boolean;
  message: string;
};

const STATUS_TIMESTAMP: Partial<Record<ExternalOrderStatus, "quotedAt" | "confirmedAt" | "receivedAt" | "deliveredAt" | "cancelledAt">> = {
  OFERTAT: "quotedAt",
  CONFIRMAT: "confirmedAt",
  RECEPTIONAT: "receivedAt",
  LIVRAT: "deliveredAt",
  ANULAT: "cancelledAt",
};

async function requireOrderAccess() {
  const appUser = await requireCurrentAppUser();
  if (!canCreateSales(appUser.role)) {
    throw new Error("Nu ai drepturi pentru comenzile la furnizori.");
  }
  return appUser;
}

export async function createExternalOrderAction(
  _state: ExternalOrderActionState,
  formData: FormData,
): Promise<ExternalOrderActionState> {
  try {
    const appUser = await requireOrderAccess();
    const data = parseOrderForm(formData);
    await assertSupplier(data.supplierId);

    const order = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('externalorder'))`;
      const last = await tx.externalOrder.findFirst({
        orderBy: { number: "desc" },
        select: { number: true },
      });
      return tx.externalOrder.create({
        data: { ...data, number: (last?.number ?? 0) + 1 },
      });
    });

    await logAudit(prisma, appUser, {
      action: "CREATE",
      entity: "ExternalOrder",
      entityId: order.id,
      summary: `Comandă externă #${order.number}: ${order.productName} pentru ${order.customerName}`,
    });
    revalidatePath("/crm", "layout");
    return { ok: true, message: `Comanda #${order.number} a fost creată.` };
  } catch (error) {
    return toActionError(error);
  }
}

export async function updateExternalOrderAction(
  _state: ExternalOrderActionState,
  formData: FormData,
): Promise<ExternalOrderActionState> {
  try {
    const appUser = await requireOrderAccess();
    const id = readString(formData, "orderId");
    if (!id) throw new Error("Lipsește comanda pentru editare.");
    const existing = await prisma.externalOrder.findUnique({
      where: { id },
      select: { status: true },
    });
    if (!existing) throw new Error("Comanda nu există.");
    if (existing.status === "LIVRAT" || existing.status === "ANULAT") {
      throw new Error("Comanda este deja închisă și nu mai poate fi modificată.");
    }
    const data = parseOrderForm(formData);
    if (existing.status === "CONFIRMAT" || existing.status === "RECEPTIONAT") {
      if (!data.supplierId) throw new Error("Comanda confirmată trebuie să păstreze un furnizor.");
      if (!data.supplierPriceLei || !data.salePriceLei) {
        throw new Error("Comanda confirmată trebuie să aibă prețuri de achiziție și de vânzare nenule.");
      }
    }
    await assertSupplier(data.supplierId);

    const order = await prisma.externalOrder.update({ where: { id }, data });
    await logAudit(prisma, appUser, {
      action: "UPDATE",
      entity: "ExternalOrder",
      entityId: order.id,
      summary: `Comandă externă #${order.number} actualizată.`,
    });
    revalidatePath("/crm", "layout");
    return { ok: true, message: "Comanda a fost actualizată." };
  } catch (error) {
    return toActionError(error);
  }
}

export async function setExternalOrderStatusAction(
  _state: ExternalOrderActionState,
  formData: FormData,
): Promise<ExternalOrderActionState> {
  try {
    const appUser = await requireOrderAccess();
    const id = readString(formData, "orderId");
    const rawStatus = readString(formData, "status");
    if (!id || !rawStatus) throw new Error("Lipsește comanda sau statusul.");
    const status = parseExternalOrderStatus(rawStatus);
    if (status === "LIVRAT" && !canWriteCatalog(appUser.role)) {
      throw new Error(
        "Confirmarea livrării și înregistrarea vânzării pentru comenzile externe se face de către director sau administrator.",
      );
    }

    let previousStatus: ExternalOrderStatus = "CERERE";
    const timestampField = STATUS_TIMESTAMP[status];
    const updated = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "ExternalOrder" WHERE id = ${id} FOR UPDATE`;
      const order = await tx.externalOrder.findUnique({ where: { id } });
      if (!order) throw new Error("Comanda nu există.");
      previousStatus = order.status;
      if (!NEXT_STATUS[order.status].includes(status)) {
        throw new Error(
          `Nu se poate trece din „${STATUS_LABELS[order.status]}" în „${STATUS_LABELS[status]}".`,
        );
      }
      if (status === "CONFIRMAT") {
        if (!order.supplierId) throw new Error("Alege furnizorul înainte de confirmare.");
        if (
          order.supplierPriceLei == null ||
          order.salePriceLei == null ||
          Number(order.supplierPriceLei) <= 0 ||
          Number(order.salePriceLei) <= 0
        ) {
          throw new Error(
            "Completează prețul de achiziție și prețul de vânzare (> 0 lei) înainte de confirmare.",
          );
        }
      }

      const saleDocumentId =
        status === "LIVRAT"
          ? await createDeliverySale(tx, appUser, order, formData)
          : undefined;

      return tx.externalOrder.update({
        where: { id },
        data: {
          status,
          ...(timestampField ? { [timestampField]: new Date() } : {}),
          ...(saleDocumentId ? { saleDocumentId } : {}),
        },
      });
    });

    await logAudit(prisma, appUser, {
      action: "UPDATE",
      entity: "ExternalOrder",
      entityId: updated.id,
      summary: `Comandă externă #${updated.number}: ${STATUS_LABELS[previousStatus]} → ${STATUS_LABELS[status]}`,
    });
    revalidatePath("/crm", "layout");
    return { ok: true, message: `Comanda #${updated.number}: ${STATUS_LABELS[status]}.` };
  } catch (error) {
    return toActionError(error);
  }
}

export async function deleteExternalOrderAction(
  _state: ExternalOrderActionState,
  formData: FormData,
): Promise<ExternalOrderActionState> {
  try {
    const appUser = await requireCurrentAppUser();
    if (!canWriteCatalog(appUser.role)) {
      throw new Error("Doar directorul sau adminul poate șterge comenzi.");
    }
    const id = readString(formData, "orderId");
    if (!id) throw new Error("Lipsește comanda.");

    const existing = await prisma.externalOrder.findUnique({
      where: { id },
      select: { saleDocumentId: true, saleDocument: { select: { number: true } } },
    });
    if (!existing) throw new Error("Comanda nu există.");
    if (existing.saleDocumentId) {
      throw new Error(
        `Comanda este legată de Vânzarea #${existing.saleDocument?.number ?? ""}. Șterge întâi vânzarea din Documente dacă livrarea trebuie anulată.`,
      );
    }

    // Livrată între timp de altcineva, comanda are deja vânzare: condiția o ține.
    const order = await prisma.externalOrder.delete({ where: { id, AND: { saleDocumentId: null } } });
    await logAudit(prisma, appUser, {
      action: "DELETE",
      entity: "ExternalOrder",
      entityId: order.id,
      summary: `Comandă externă #${order.number} ștearsă (${order.productName}, ${order.customerName}).`,
    });
    revalidatePath("/crm", "layout");
    return { ok: true, message: `Comanda #${order.number} a fost ștearsă.` };
  } catch (error) {
    return toActionError(error);
  }
}

/**
 * Vânzarea născută la livrarea unei comenzi externe.
 *
 * Fluxul se oprea la LIVRAT și nu ajungea în NICIUN raport — nici închiderea de
 * zi, nici TVA, nici statistici, nici profitul pe client — deși costul și prețul
 * erau deja captate. Documentul creat aici e exact forma pe care rapoartele o
 * știu deja: o vânzare cu o linie externă (`productId` null), deci stocul nu se
 * atinge, iar cealaltă implementare a aceleiași idei (linii externe pe vânzări
 * obișnuite) și aceasta ajung în sfârșit în același loc.
 */
async function createDeliverySale(
  tx: Prisma.TransactionClient,
  actor: AuditActor,
  order: {
    id: string;
    number: number;
    customerName: string;
    customerPhone?: string | null;
    productName: string;
    productCode: string | null;
    quantity: number;
    supplierId: string | null;
    supplierPriceLei: Prisma.Decimal | null;
    salePriceLei: Prisma.Decimal | null;
    saleDocumentId: string | null;
  },
  formData: FormData,
) {
  const locked = await tx.$queryRaw<{ saleDocumentId: string | null }[]>`
    SELECT "saleDocumentId" FROM "ExternalOrder" WHERE id = ${order.id} FOR UPDATE`;
  if (locked.length === 0) throw new Error("Comanda nu există.");
  if (locked[0].saleDocumentId) {
    throw new Error("Comanda are deja o vânzare înregistrată.");
  }
  if (order.salePriceLei == null || Number(order.salePriceLei) <= 0) {
    throw new Error("Completează prețul de vânzare (> 0 lei) înainte de livrare.");
  }

  const paymentMethod = parseRequiredSalePaymentMethod(
    readString(formData, "paymentMethod"),
  );
  const cashRegistered = null;

  const warehouse = await tx.warehouse.findFirst({
    where: { active: true },
    orderBy: [{ isDefault: "desc" }, { name: "asc" }],
    select: { id: true, name: true },
  });
  if (!warehouse) throw new Error("Nu există niciun depozit activ.");

  const existingPartner = await tx.partner.findFirst({
    where: { name: { equals: order.customerName, mode: "insensitive" } },
    select: { id: true, kind: true, phone: true },
  });
  let partnerId: string;
  if (existingPartner) {
    const needsKindUpgrade = existingPartner.kind === "SUPPLIER";
    const needsPhone = !existingPartner.phone && Boolean(order.customerPhone);
    if (needsKindUpgrade || needsPhone) {
      await tx.partner.update({
        where: { id: existingPartner.id },
        data: {
          ...(needsKindUpgrade ? { kind: "BOTH" } : {}),
          ...(needsPhone ? { phone: order.customerPhone } : {}),
        },
      });
    }
    partnerId = existingPartner.id;
  } else {
    const createdPartner = await tx.partner.create({
      data: {
        name: order.customerName,
        phone: order.customerPhone ?? null,
        kind: "CUSTOMER",
      },
      select: { id: true },
    });
    partnerId = createdPartner.id;
  }

  const unitPriceLei = Math.round(Number(order.salePriceLei) * 100) / 100;
  const totalLei = Math.round(unitPriceLei * order.quantity * 100) / 100;
  const sale = await tx.stockDocument.create({
    data: {
      type: "SALE",
      number: await nextStockDocumentNumber(tx, "SALE"),
      documentDate: new Date(),
      warehouseId: warehouse.id,
      partnerId,
      notes: `Comandă la furnizor #${order.number}`,
      totalLei,
      paymentMethod,
      cashRegistered,
      lines: {
        create: [
          {
            // Linie externă: piesa nu e în catalog, deci stocul nu se mișcă.
            productId: null,
            externalName: order.productName,
            externalCode: order.productCode,
            externalSupplierId: order.supplierId,
            quantity: order.quantity,
            unitPriceEuro: unitPriceLei,
            unitCostLei: order.supplierPriceLei,
          },
        ],
      },
    },
    select: { id: true, number: true },
  });

  await logAuditRequired(tx, actor, {
    action: "CREATE",
    entity: "StockDocument",
    entityId: sale.id,
    summary: `Vânzare #${sale.number} creată din comanda externă #${order.number} (${totalLei} lei) — ${warehouse.name}`,
    details: { externalOrderId: order.id, paymentMethod, totalLei },
  });

  return sale.id;
}

/**
 * `supplierId` venea din formular nevalidat: un id inventat trecea până la FK,
 * iar un CLIENT ales din greșeală ar fi rămas „furnizorul" comenzii.
 */
async function assertSupplier(supplierId: string | null) {
  if (!supplierId) return;
  const partner = await prisma.partner.findUnique({
    where: { id: supplierId },
    select: { kind: true },
  });
  if (!partner) throw new Error("Furnizorul ales nu există.");
  if (partner.kind === "CUSTOMER") throw new Error("Partenerul ales nu este furnizor.");
}

function parseOrderForm(formData: FormData) {
  const customerName = readString(formData, "customerName");
  const productName = readString(formData, "productName");
  if (!customerName) throw new Error("Completează numele clientului.");
  if (!productName) throw new Error("Completează denumirea piesei.");

  const quantity = Number(readString(formData, "quantity") || "1");
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new Error("Cantitatea trebuie să fie un număr întreg pozitiv.");
  }

  const offerValidUntil = readString(formData, "offerValidUntil");

  return {
    customerName,
    customerPhone: readString(formData, "customerPhone") || null,
    productName,
    productCode: readString(formData, "productCode") || null,
    quantity,
    supplierId: readString(formData, "supplierId") || null,
    supplierPriceLei: readDecimal(formData, "supplierPriceLei"),
    salePriceLei: readDecimal(formData, "salePriceLei"),
    offerValidUntil: parseOfferDate(offerValidUntil),
    notes: readString(formData, "notes") || null,
  };
}

/**
 * Valabilitatea ofertei. Fără gardă, o dată tastată greșit ajungea `Invalid
 * Date` în baza de date — spre deosebire de conturile de plată, care o verifică.
 */
function parseOfferDate(value: string) {
  if (!value) return null;
  const date = new Date(`${value}T12:00:00.000Z`);
  if (Number.isNaN(date.getTime())) {
    throw new Error("Data de valabilitate a ofertei nu este validă.");
  }
  return date;
}

function readDecimal(formData: FormData, key: string) {
  const raw = readString(formData, key);
  if (!raw) return null;
  const value = Number(raw.replace(",", "."));
  if (!Number.isFinite(value) || value < 0) {
    throw new Error("Prețurile trebuie să fie numere pozitive.");
  }
  return value;
}

function readString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function toActionError(error: unknown): ExternalOrderActionState {
  return { ok: false, message: actionErrorMessage(error, "Comanda nu a putut fi salvată.") };
}
