"use server";

import { revalidatePath } from "next/cache";
import { requireCurrentAppUser } from "@/lib/auth/access";
import { canReviewOperations, canWriteCatalog } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { logAuditRequired } from "@/lib/audit";
import { getAuditEntryDetails } from "@/lib/audit/queries";
import { productIdsToResolve } from "@/lib/audit/view";
import { compareCalendarDays } from "@/lib/operations/date-input";
import {
  aggregateRestockRequests,
  reconcileSaleRestockTasks,
} from "@/lib/operations/restock";
import type { SalePaymentMethod, StockDocumentType } from "@/generated/prisma/enums";
import { countOf } from "@/app/crm/_components/format";

export type RestoreActionState = { ok: boolean; message: string };

type DeletedSnapshot = {
  type: string;
  number: number;
  documentDate: string;
  sourceDocumentId?: string | null;
  transferGroupId?: string | null;
  paymentMethod?: string | null;
  cashRegistered?: boolean | null;
  externalNumber?: string | null;
  discountPercent?: number | null;
  notes: string | null;
  totalLei: number | null;
  totalEuro: number | null;
  warehouse: string | null;
  partner: string | null;
  lines: {
    productId: string | null;
    externalName?: string | null;
    externalCode?: string | null;
    externalSupplierId?: string | null;
    product: string | null;
    quantity: number;
    price: number;
    unitPriceEuro?: number | null;
    unitCostLei?: number | null;
  }[];
};

const DOC_TYPES = new Set(["RECEIPT", "SALE", "RETURN", "ADJUSTMENT"]);
const SALE_PAYMENT_METHODS = new Set<SalePaymentMethod>(["CASH", "CARD", "CREDIT", "TRANSFER"]);

function externalLineKey(line: { externalName?: string | null; externalCode?: string | null }) {
  return `${(line.externalCode ?? "").trim().toUpperCase()}::${(line.externalName ?? "").trim().toUpperCase()}`;
}

/**
 * Restaurează un document șters, din snapshot-ul păstrat în jurnalul de audit.
 * Recreează documentul + liniile și re-aplică efectul asupra stocului.
 */
export async function restoreDocumentAction(
  _state: RestoreActionState,
  formData: FormData,
): Promise<RestoreActionState> {
  try {
    const user = await requireCurrentAppUser();
    if (!canWriteCatalog(user.role)) {
      throw new Error("Nu ai drepturi pentru restaurare.");
    }

    const auditId = String(formData.get("auditId") ?? "").trim();
    if (!auditId) throw new Error("Intrare de jurnal lipsă.");

    let restoredNumber = 0;
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM "AuditLog" WHERE id = ${auditId} FOR UPDATE`;
      const entry = await tx.auditLog.findUnique({ where: { id: auditId } });
      if (!entry || entry.action !== "DELETE" || entry.entity !== "StockDocument") {
        throw new Error("Intrarea de jurnal nu este o ștergere de document.");
      }
      const details = entry.details as { deleted?: DeletedSnapshot; restoredDocumentId?: string } | null;
      const snapshot = details?.deleted;
      if (!snapshot || !DOC_TYPES.has(snapshot.type)) {
        throw new Error("Intrarea de jurnal nu conține un snapshot restaurabil.");
      }
      if (details?.restoredDocumentId) {
        throw new Error("Documentul a fost deja restaurat din această intrare.");
      }
      // Jumătățile de transfer nu se restaurează individual — ar dezechilibra stocul.
      if (
        snapshot.transferGroupId ||
        snapshot.notes?.includes("Ieșire către ") ||
        snapshot.notes?.includes("Intrare din ") ||
        snapshot.notes?.endsWith("Ieșire către locația destinație.") ||
        snapshot.notes?.endsWith("Intrare din locația sursă.")
      ) {
        throw new Error(
          "Jumătățile de transfer nu se pot restaura. Creează transferul din nou.",
        );
      }

      const type = snapshot.type as StockDocumentType;
      const warehouse = snapshot.warehouse
        ? await tx.warehouse.findUnique({ where: { name: snapshot.warehouse } })
        : null;
      if (!warehouse) {
        throw new Error(`Depozitul „${snapshot.warehouse ?? "?"}" nu mai există.`);
      }

      let sourceSale: {
        id: string;
        type: StockDocumentType;
        warehouseId: string;
        documentDate: Date;
        lines: {
          productId: string | null;
          externalName: string | null;
          externalCode: string | null;
          quantity: number;
        }[];
      } | null = null;
      if (type === "RETURN") {
        if (!snapshot.sourceDocumentId) {
          throw new Error(
            "Returul nu poate fi restaurat deoarece snapshot-ul vechi nu păstrează vânzarea sursă.",
          );
        }
        const lockedSale = await tx.$queryRaw<{ id: string }[]>`
          SELECT id FROM "StockDocument"
          WHERE id = ${snapshot.sourceDocumentId} AND type = 'SALE'
          FOR UPDATE`;
        if (lockedSale.length === 0) {
          throw new Error("Vânzarea sursă a returului nu mai există.");
        }
        sourceSale = await tx.stockDocument.findUnique({
          where: { id: snapshot.sourceDocumentId },
          select: {
            id: true,
            type: true,
            warehouseId: true,
            documentDate: true,
            lines: {
              select: {
                productId: true,
                externalName: true,
                externalCode: true,
                quantity: true,
              },
            },
          },
        });
        if (!sourceSale || sourceSale.type !== "SALE") {
          throw new Error("Vânzarea sursă a returului nu mai există.");
        }
        if (sourceSale.warehouseId !== warehouse.id) {
          throw new Error("Returul și vânzarea sursă au locații diferite.");
        }
        const restoredDate = new Date(`${snapshot.documentDate}T12:00:00`);
        if (compareCalendarDays(restoredDate, sourceSale.documentDate) < 0) {
          throw new Error("Data returului este înaintea datei vânzării sursă.");
        }
        const existingReturnLines = await tx.stockDocumentLine.findMany({
          where: {
            document: {
              type: "RETURN",
              sourceDocumentId: snapshot.sourceDocumentId,
            },
          },
          select: {
            productId: true,
            externalName: true,
            externalCode: true,
            quantity: true,
          },
        });
        const alreadyReturned = new Map<string, number>();
        const alreadyReturnedExternal = new Map<string, number>();
        for (const line of existingReturnLines) {
          if (line.productId) {
            alreadyReturned.set(
              line.productId,
              (alreadyReturned.get(line.productId) ?? 0) + line.quantity,
            );
          } else {
            const key = externalLineKey(line);
            alreadyReturnedExternal.set(key, (alreadyReturnedExternal.get(key) ?? 0) + line.quantity);
          }
        }
        const soldByProduct = new Map<string, number>();
        const soldByExternal = new Map<string, number>();
        for (const line of sourceSale.lines) {
          if (line.productId) {
            soldByProduct.set(line.productId, (soldByProduct.get(line.productId) ?? 0) + line.quantity);
          } else {
            const key = externalLineKey(line);
            soldByExternal.set(key, (soldByExternal.get(key) ?? 0) + line.quantity);
          }
        }
        const restoringByProduct = new Map<string, number>();
        const restoringByExternal = new Map<string, number>();
        for (const line of snapshot.lines) {
          if (line.productId) {
            restoringByProduct.set(line.productId, (restoringByProduct.get(line.productId) ?? 0) + line.quantity);
          } else {
            const key = externalLineKey(line);
            restoringByExternal.set(key, (restoringByExternal.get(key) ?? 0) + line.quantity);
          }
        }
        for (const [productId, restoringQty] of restoringByProduct) {
          const sold = soldByProduct.get(productId);
          if (sold == null) {
            throw new Error("Un produs din retur nu face parte din vânzarea sursă.");
          }
          if ((alreadyReturned.get(productId) ?? 0) + restoringQty > sold) {
            throw new Error("Restaurarea ar depăși cantitatea vândută pentru un produs.");
          }
        }
        for (const [extKey, restoringQty] of restoringByExternal) {
          const sold = soldByExternal.get(extKey);
          if (sold == null) {
            throw new Error("O piesă externă din retur nu face parte din vânzarea sursă.");
          }
          if ((alreadyReturnedExternal.get(extKey) ?? 0) + restoringQty > sold) {
            throw new Error("Restaurarea ar depăși cantitatea vândută pentru o piesă externă.");
          }
        }
      }

      // Liniile externe n-au produs în catalog și nu ating stocul.
      const catalogLines = snapshot.lines.filter(
        (line): line is typeof line & { productId: string } => line.productId != null,
      );

      // Toate produsele trebuie să mai existe.
      const productIds = [...new Set(catalogLines.map((line) => line.productId))];
      const existing = await tx.product.findMany({
        where: { id: { in: productIds } },
        select: { id: true },
      });
      const existingIds = new Set(existing.map((p) => p.id));
      const missing = catalogLines.filter((line) => !existingIds.has(line.productId));
      if (missing.length > 0) {
        throw new Error(
          `Nu se poate restaura: produse șterse între timp (${missing
            .map((line) => line.product ?? line.productId)
            .join(", ")}).`,
        );
      }

      let partnerId: string | null = null;
      if (snapshot.partner) {
        const desiredKind = type === "RECEIPT" ? "SUPPLIER" : "CUSTOMER";
        const foundPartner = await tx.partner.findFirst({
          where: { name: { equals: snapshot.partner, mode: "insensitive" } },
          select: { id: true, kind: true },
        });
        if (foundPartner) {
          partnerId = foundPartner.id;
          if (foundPartner.kind !== "BOTH" && foundPartner.kind !== desiredKind) {
            await tx.partner.update({
              where: { id: foundPartner.id },
              data: { kind: "BOTH" },
            });
          }
        } else {
          const createdPartner = await tx.partner.create({
            data: { name: snapshot.partner, kind: desiredKind },
            select: { id: true },
          });
          partnerId = createdPartner.id;
        }
      }

      // Numărul original dacă e liber, altfel următorul liber.
      const numberTaken = await tx.stockDocument.findUnique({
        where: { type_number: { type, number: snapshot.number } },
        select: { id: true },
      });
      let number = snapshot.number;
      if (numberTaken) {
        const last = await tx.stockDocument.findFirst({
          where: { type },
          orderBy: { number: "desc" },
          select: { number: true },
        });
        number = (last?.number ?? 0) + 1;
      }

      const usesSalePrice = type === "SALE" || type === "RETURN";
      const restoredPaymentMethod =
        snapshot.paymentMethod && SALE_PAYMENT_METHODS.has(snapshot.paymentMethod as SalePaymentMethod)
          ? (snapshot.paymentMethod as SalePaymentMethod)
          : null;

      const document = await tx.stockDocument.create({
        data: {
          type,
          number,
          documentDate: new Date(`${snapshot.documentDate}T12:00:00`),
          warehouseId: warehouse.id,
          partnerId,
          sourceDocumentId: type === "RETURN" ? snapshot.sourceDocumentId : null,
          paymentMethod: usesSalePrice ? restoredPaymentMethod : null,
          cashRegistered: type === "SALE" ? (snapshot.cashRegistered ?? null) : null,
          externalNumber: snapshot.externalNumber ?? null,
          discountPercent: snapshot.discountPercent ?? null,
          notes: snapshot.notes
            ? `${snapshot.notes} (restaurat din jurnal)`
            : "(restaurat din jurnal)",
          totalLei: snapshot.totalLei,
          totalEuro: snapshot.totalEuro,
          lines: {
            create: snapshot.lines.map((line) => ({
              productId: line.productId,
              externalName: line.externalName ?? null,
              externalCode: line.externalCode ?? null,
              externalSupplierId: line.externalSupplierId ?? null,
              quantity: line.quantity,
              unitPriceEuro:
                line.unitPriceEuro !== undefined
                  ? line.unitPriceEuro
                  : usesSalePrice
                    ? line.price || null
                    : null,
              unitCostLei:
                line.unitCostLei !== undefined
                  ? line.unitCostLei
                  : !usesSalePrice
                    ? line.price || null
                    : null,
            })),
          },
        },
      });

      if (type === "SALE" && warehouse.name === "Pavilion 110A") {
        await tx.restockTask.createMany({
          data: aggregateRestockRequests(catalogLines).map((line) => ({
            productId: line.productId,
            warehouseId: warehouse.id,
            sourceDocumentId: document.id,
            quantity: line.quantity,
            requestedAt: document.documentDate,
          })),
        });
      }

      if (type === "RETURN" && sourceSale) {
        await reconcileSaleRestockTasks(tx, sourceSale.id);
      }

      // Re-aplică efectul de stoc (SALE scade, restul adună cantitatea semnată).
      for (const line of catalogLines) {
        const effect = type === "SALE" ? -line.quantity : line.quantity;
        const stock = await tx.warehouseStock.upsert({
          where: {
            productId_warehouseId: { productId: line.productId, warehouseId: warehouse.id },
          },
          create: { productId: line.productId, warehouseId: warehouse.id, quantity: 0 },
          update: {},
        });
        const next = stock.quantity + effect;
        if (next < 0) {
          throw new Error(
            `Stoc insuficient pentru a restaura vânzarea (produsul ${line.product ?? line.productId}).`,
          );
        }
        await tx.warehouseStock.update({ where: { id: stock.id }, data: { quantity: next } });
        const stocks = await tx.warehouseStock.findMany({
          where: { productId: line.productId },
          select: { quantity: true },
        });
        await tx.product.update({
          where: { id: line.productId },
          data: { stock: stocks.reduce((sum, s) => sum + s.quantity, 0) },
        });
      }

      // Marchează intrarea ca restaurată (anti dublă-restaurare).
      await tx.auditLog.update({
        where: { id: entry.id },
        data: { details: { ...details, restoredDocumentId: document.id } },
      });

      await logAuditRequired(tx, user, {
        action: "CREATE",
        entity: "StockDocument",
        entityId: document.id,
        summary: `Document restaurat din jurnal: #${number} (original #${snapshot.number}, ${countOf(snapshot.lines.length, "un produs", "produse")})`,
        details: { restoredFromAuditId: entry.id },
      });

      restoredNumber = number;
    });

    revalidatePath("/crm", "layout");
    return { ok: true, message: `Document restaurat cu numărul #${restoredNumber}.` };
  } catch (error) {
    if (error instanceof Error && error.message) {
      return { ok: false, message: error.message };
    }
    return { ok: false, message: "Restaurarea a eșuat." };
  }
}

/**
 * Snapshot-ul unei intrări de jurnal, cerut din UI doar la deschiderea
 * secțiunii „Vezi detalii" — lista nu-l mai aduce (era ~9 MB pe 200 de rânduri).
 */
export async function loadAuditDetailsAction(id: string) {
  const user = await requireCurrentAppUser();
  if (!canReviewOperations(user.role)) {
    throw new Error("Nu ai drepturi pentru jurnal.");
  }
  const details = await getAuditEntryDetails(id);
  const ids = productIdsToResolve(details);
  const products = ids.length
    ? await prisma.product.findMany({
        where: { id: { in: ids } },
        select: { id: true, externalCode: true, description: true },
      })
    : [];
  const productNames = Object.fromEntries(
    products.map((p) => [p.id, `${p.externalCode ? `${p.externalCode} · ` : ""}${p.description}`]),
  );
  return { details, productNames };
}
