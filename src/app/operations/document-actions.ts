"use server";

import { revalidatePath } from "next/cache";
import { requireCurrentAppUser } from "@/lib/auth/access";
import { canWriteCatalog } from "@/lib/roles";
import { actionErrorMessage } from "@/lib/action-error";
import { prisma } from "@/lib/prisma";
import { documentSnapshot, logAuditRequired } from "@/lib/audit";
import { reconcileSaleRestockTasks } from "@/lib/operations/restock";
import { compareCalendarDays, formatDateInputValue } from "@/lib/operations/date-input";
import {
  ensureSupplierPartner,
  normalizeOptionalPartnerId,
} from "@/lib/operations/supplier-selection";
import { applyReceiptCost } from "@/lib/operations/receipt-cost";
import { DOCUMENT_TX_OPTIONS } from "@/lib/operations/transaction-limits";
import {
  mergeDocumentHeader,
  mergeDocumentLines,
  mergeLineFromDb,
  parseDocumentBase,
  type LineConflict,
  type MergeHeader,
} from "@/lib/operations/document-merge";
import {
  applyWarehouseStockDeltas,
  ensureWarehouseStockRows,
  sumDeltasByProduct,
  syncProductAggregateStocks,
} from "@/lib/operations/stock-mutations";
import {
  assertSalePaymentMethodDocumentType,
  parseOptionalSalePaymentMethod,
  salePaymentMethodLabel,
} from "@/lib/operations/sale-payment-method";
import { countOf } from "@/app/crm/_components/format";

export type DocumentActionState = { ok: boolean; message: string };

const FALLBACK: DocumentActionState = { ok: false, message: "Operațiunea a eșuat." };


async function requireWrite() {
  const user = await requireCurrentAppUser();
  if (!canWriteCatalog(user.role)) {
    throw new Error("Nu ai drepturi pentru această operațiune.");
  }
  return user;
}

const TYPE_LABEL: Record<string, string> = {
  RECEIPT: "Recepție",
  SALE: "Vânzare",
  RETURN: "Retur",
  ADJUSTMENT: "Ajustare/Transfer",
};

function fail(error: unknown): DocumentActionState {
  return { ok: false, message: actionErrorMessage(error, FALLBACK.message) };
}

function readString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export async function updateSalePaymentMethodAction(
  _state: DocumentActionState,
  formData: FormData,
): Promise<DocumentActionState> {
  try {
    const user = await requireWrite();
    const id = readString(formData, "id");
    if (!id) throw new Error("Document lipsă.");
    const paymentMethod = parseOptionalSalePaymentMethod(
      readString(formData, "paymentMethod"),
    );
    let changed = false;

    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "StockDocument" WHERE id = ${id} FOR UPDATE`;
      const doc = await tx.stockDocument.findUnique({
        where: { id },
        select: {
          id: true,
          type: true,
          number: true,
          paymentMethod: true,
          partnerId: true,
          paymentAccount: { select: { id: true, number: true, paidAt: true } },
        },
      });
      if (!doc) throw new Error("Document inexistent.");
      assertSalePaymentMethodDocumentType(doc.type);
      if ((paymentMethod === "CREDIT" || paymentMethod === "TRANSFER") && !doc.partnerId) {
        throw new Error(
          "Vânzarea este pe Consumator final. Asociază întâi un client înainte de a o trece pe datorie sau transfer.",
        );
      }
      if (
        doc.paymentAccount?.paidAt &&
        paymentMethod !== "TRANSFER" &&
        paymentMethod !== "CREDIT"
      ) {
        throw new Error(
          `Vânzarea aparține Contului de plată #${doc.paymentAccount.number} (achitat prin bancă) și nu poate fi trecută pe numerar/card.`,
        );
      }
      if (doc.paymentMethod === paymentMethod) return;

      await tx.stockDocument.update({
        where: { id },
        data: { paymentMethod },
      });
      await logAuditRequired(tx, user, {
        action: "UPDATE",
        entity: "StockDocument",
        entityId: id,
        summary: `Vânzare #${doc.number}: metoda de plată schimbată din „${salePaymentMethodLabel(doc.paymentMethod)}” în „${salePaymentMethodLabel(paymentMethod)}”`,
        details: {
          before: { paymentMethod: doc.paymentMethod },
          after: { paymentMethod },
        },
      });
      changed = true;
    });

    revalidatePath("/crm", "layout");
    return {
      ok: true,
      message: changed
        ? "Metoda de plată a fost actualizată."
        : "Metoda de plată este deja setată astfel.",
    };
  } catch (error) {
    return fail(error);
  }
}

/**
 * Delete a stock document and reverse its stock effect:
 * RECEIPT/RETURN/ADJUSTMENT added `line.quantity` (signed), SALE subtracted it,
 * so we undo by subtracting the originally applied effect.
 */
export async function deleteDocumentAction(
  _state: DocumentActionState,
  formData: FormData,
): Promise<DocumentActionState> {
  try {
    const user = await requireWrite();
    const id = readString(formData, "id");
    if (!id) throw new Error("Document lipsă.");

    let message = "Document șters și stoc reversat.";
    await prisma.$transaction(async (tx) => {
      const include = {
        lines: { include: { product: { select: { description: true, externalCode: true } } } },
        warehouse: { select: { name: true } },
        partner: { select: { name: true } },
        paymentAccount: { select: { id: true, number: true, eFacturaStatus: true } },
        externalOrder: { select: { id: true, number: true } },
      } as const;
      // Blocat înainte de citire (și perechea transferului): o editare sau un retur
      // salvat în același moment ar schimba liniile pe care le reversăm.
      await tx.$queryRaw`
        SELECT id FROM "StockDocument"
        WHERE id = ${id}
           OR "transferGroupId" = (SELECT "transferGroupId" FROM "StockDocument" WHERE id = ${id})
        ORDER BY id
        FOR UPDATE`;
      const doc = await tx.stockDocument.findUnique({ where: { id }, include });
      if (!doc) throw new Error("Document inexistent.");

      // O vânzare cu retururi legate nu se poate șterge — s-ar dubla stocul
      // (returul a pus deja o parte din marfă înapoi).
      if (doc.type === "SALE") {
        const returnsCount = await tx.stockDocument.count({
          where: { type: "RETURN", sourceDocumentId: id },
        });
        if (returnsCount > 0) {
          throw new Error(
            `Vânzarea are ${countOf(returnsCount, "un retur legat. Șterge întâi returul", "retururi legate. Șterge întâi retururile")}.`,
          );
        }
        if (doc.paymentAccount) {
          if (doc.paymentAccount.eFacturaStatus !== "NOT_SENT") {
            throw new Error(
              `Vânzarea aparține Contului de plată #${doc.paymentAccount.number} (trimis în e-Factura) și nu poate fi ștearsă.`,
            );
          }
          await tx.paymentAccount.update({
            where: { id: doc.paymentAccount.id },
            data: { fulfilledAt: null, saleDocumentId: null },
          });
        }
        if (doc.externalOrder) {
          await tx.externalOrder.update({
            where: { id: doc.externalOrder.id },
            data: { status: "RECEPTIONAT", deliveredAt: null, saleDocumentId: null },
          });
        }
      }

      // Un transfer are două jumătăți (ieșire + intrare) — se șterg împreună,
      // altfel stocul rămâne dezechilibrat.
      const docsToDelete = doc.transferGroupId
        ? await tx.stockDocument.findMany({
            where: { transferGroupId: doc.transferGroupId },
            include,
          })
        : [doc];

      for (const target of docsToDelete) {
        await logAuditRequired(tx, user, {
          action: "DELETE",
          entity: "StockDocument",
          entityId: target.id,
          summary: `${TYPE_LABEL[target.type] ?? target.type} #${target.number} ${target.type === "SALE" || target.type === "RECEIPT" ? "ștearsă" : "șters"} (${countOf(target.lines.length, "un produs", "produse")}) — stoc reversat`,
          details: { deleted: documentSnapshot(target) },
        });

        // Reversarea pe loturi: rând cu rând, documentele lungi treceau de
        // limita tranzacției. Liniile externe nu au atins stocul — nimic de dat
        // înapoi. Stocul poate coborî sub zero (marfa a plecat între timp),
        // exact ca înainte.
        const reversals = sumDeltasByProduct(
          target.lines.flatMap((line) =>
            line.productId
              ? [
                  {
                    productId: line.productId,
                    quantity: target.type === "SALE" ? line.quantity : -line.quantity,
                  },
                ]
              : [],
          ),
        );
        if (reversals.length > 0) {
          await ensureWarehouseStockRows(
            tx,
            reversals.map((delta) => delta.productId),
            target.warehouseId,
          );
          await applyWarehouseStockDeltas(tx, target.warehouseId, reversals, {
            allowNegative: true,
          });
          await syncProductAggregateStocks(
            tx,
            reversals.map((delta) => delta.productId),
          );
        }

        await tx.restockTask.deleteMany({ where: { sourceDocumentId: target.id } });
        await tx.stockDocument.delete({ where: { id: target.id } });
      }

      // Retur șters = recalculează exact ce a rămas de adus pentru vânzare.
      if (doc.type === "RETURN" && doc.sourceDocumentId) {
        await reconcileSaleRestockTasks(tx, doc.sourceDocumentId);
      }

      if (docsToDelete.length > 1) {
        message = "Transfer șters (ambele jumătăți) și stoc reversat.";
      }
    // Reversarea merge linie cu linie: documentele lungi depășesc cele 5 s implicite.
    }, DOCUMENT_TX_OPTIONS);

    revalidatePath("/crm", "layout");
    return { ok: true, message };
  } catch (error) {
    return fail(error);
  }
}

/**
 * Edit a document's lines (quantity + unit price) and header, reconciling stock.
 * Strategy: reverse the old lines' stock effect, replace the lines, re-apply.
 * Product per line stays fixed (productId is carried in a hidden field).
 */
export async function updateDocumentLinesAction(
  _state: DocumentActionState,
  formData: FormData,
): Promise<DocumentActionState> {
  try {
    const user = await requireWrite();
    const id = readString(formData, "id");
    if (!id) throw new Error("Document lipsă.");

    const productIds = formData.getAll("lineProductId").map((v) => String(v).trim());
    const quantities = formData.getAll("lineQuantity").map((v) => String(v));
    const prices = formData.getAll("linePrice").map((v) => String(v));
    const externalNames = formData.getAll("lineExternalName").map((v) => String(v).trim());
    const externalCodes = formData.getAll("lineExternalCode").map((v) => String(v).trim());
    const externalSupplierIds = formData.getAll("lineExternalSupplierId").map((v) => String(v).trim());
    const externalCosts = formData.getAll("lineExternalCostLei").map((v) => String(v));

    const dateRaw = readString(formData, "documentDate");
    const notes = readString(formData, "notes") || null;
    const hasPartnerNameField = formData.has("partnerName");
    const partnerName = readString(formData, "partnerName");
    const requestedWarehouseId = readString(formData, "warehouseId");
    const selectedPartnerId = normalizeOptionalPartnerId(readString(formData, "partnerId"));
    if (dateRaw && Number.isNaN(new Date(`${dateRaw}T12:00:00`).getTime())) {
      throw new Error("Data documentului nu este validă.");
    }
    // Versiunea documentului de la care a pornit editarea. Fără ea nu se poate
    // ști ce a schimbat operatorul și ce a salvat altcineva între timp.
    const baseRaw = readString(formData, "documentBase");
    if (!baseRaw) {
      throw new Error("Pagina este veche. Reîncarcă pagina și editează din nou.");
    }

    const seenProducts = new Set<string>();
    const formLines = productIds.flatMap((productId, i) => {
      const quantity = Number(quantities[i]);
      const raw = (prices[i] ?? "").trim().replace(",", ".");
      const price = raw ? Number(raw) : null;
      const externalName = externalNames[i] ?? "";
      const rawCost = (externalCosts[i] ?? "").trim().replace(",", ".");
      const externalCost = rawCost ? Number(rawCost) : null;
      // Rând adăugat dar lăsat gol: se scoate singur, nu blochează salvarea.
      if (!productId && !externalName) return [];
      if (productId && seenProducts.has(productId)) {
        throw new Error(`Produsul de pe poziția ${i + 1} este adăugat de mai multe ori.`);
      }
      // Ajustările (inventar) au diferențe cu semn; restul documentelor doar
      // cantități pozitive — semnul se validează după ce știm tipul (în tranzacție).
      if (!Number.isInteger(quantity) || quantity === 0) {
        throw new Error(`Cantitate invalidă pe poziția ${i + 1}.`);
      }
      if (price !== null && (!Number.isFinite(price) || price < 0)) {
        throw new Error(`Preț invalid pe poziția ${i + 1}.`);
      }
      if (externalCost !== null && (!Number.isFinite(externalCost) || externalCost < 0)) {
        throw new Error(`Cost invalid pe poziția ${i + 1}.`);
      }
      if (productId) seenProducts.add(productId);
      return [{
        productId: productId || null,
        externalName: productId ? null : externalName || null,
        externalCode: productId ? null : externalCodes[i] || null,
        externalSupplierId: productId ? null : externalSupplierIds[i] || null,
        externalCost: productId ? null : externalCost,
        quantity,
        price,
      }];
    });
    if (formLines.length === 0) throw new Error("Documentul trebuie să aibă cel puțin un produs.");

    let conflicts: LineConflict[] = [];
    let mergedWithOthers = false;

    await prisma.$transaction(async (tx) => {
      // Două salvări simultane ale aceluiași document se așteaptă una pe alta;
      // a doua citește liniile scrise de prima și se îmbină peste ele.
      await tx.$queryRaw`SELECT id FROM "StockDocument" WHERE id = ${id} FOR UPDATE`;
      const doc = await tx.stockDocument.findUnique({
        where: { id },
        include: {
          lines: { include: { product: { select: { description: true, externalCode: true } } } },
          warehouse: { select: { name: true } },
          partner: { select: { name: true } },
          paymentAccount: { select: { id: true, number: true } },
        },
      });
      if (!doc) throw new Error("Document inexistent.");
      if (doc.type === "SALE" && doc.paymentAccount) {
        throw new Error(
          `Vânzarea aparține Contului de plată #${doc.paymentAccount.number}. Modificarea liniilor ar desincroniza proforma/factura.`,
        );
      }

      const base = parseDocumentBase(baseRaw, doc.type !== "ADJUSTMENT");
      if (!base) throw new Error("Pagina este veche. Reîncarcă pagina și editează din nou.");

      // Se aplică doar ce a schimbat operatorul față de versiunea lui; ce a
      // salvat altcineva între timp rămâne (înainte: tabul vechi ștergea tot).
      const labels = new Map(
        doc.lines.map((line) => [
          line.productId ?? "",
          line.product
            ? [line.product.externalCode, line.product.description].filter(Boolean).join(" ")
            : line.externalName ?? "",
        ]),
      );
      const mergedLines = mergeDocumentLines(
        base.lines,
        formLines.map((line) => ({
          ...line,
          // Inventarul nu are preț pe formular; returul îl ia oricum din vânzare.
          price: doc.type === "ADJUSTMENT" ? null : line.price,
        })),
        doc.lines.map((line) => mergeLineFromDb(line, doc.type)),
        (line) => (line.productId ? labels.get(line.productId) || line.productId : line.externalName ?? "piesă externă"),
      );
      const theirsHeader: MergeHeader = {
        documentDate: formatDateInputValue(doc.documentDate),
        notes: doc.notes?.trim() ?? "",
        warehouseId: doc.warehouseId,
        partnerId: doc.partnerId ?? "",
        partnerName: doc.partner?.name ?? "",
      };
      const mergedHeader = mergeDocumentHeader(
        base.header,
        {
          // Câmp lipsă din formular = neatins. Dacă `partnerName` există și a fost golit, se șterge partenerul.
          documentDate: dateRaw || base.header.documentDate,
          notes: notes ?? "",
          warehouseId: requestedWarehouseId || base.header.warehouseId,
          partnerId: doc.type === "RECEIPT" ? (selectedPartnerId ?? "") : base.header.partnerId,
          partnerName:
            doc.type === "SALE" && hasPartnerNameField
              ? partnerName
              : doc.type !== "RECEIPT" && partnerName
                ? partnerName
                : base.header.partnerName,
        },
        theirsHeader,
      );
      conflicts = mergedLines.conflicts;
      mergedWithOthers = mergedLines.theirsChanged || mergedHeader.theirsChanged;
      const lines = mergedLines.lines;
      if (lines.length === 0) throw new Error("Documentul trebuie să aibă cel puțin un produs.");
      const header = mergedHeader.header;
      const documentDate =
        header.documentDate && header.documentDate !== theirsHeader.documentDate
          ? new Date(`${header.documentDate}T12:00:00`)
          : undefined;
      if (documentDate && Number.isNaN(documentDate.getTime())) {
        throw new Error("Data documentului nu este validă.");
      }

      // Jumătățile de transfer nu se editează pe linii — ar desincroniza
      // cealaltă jumătate. Se șterge transferul și se creează din nou.
      if (doc.transferGroupId) {
        throw new Error(
          "Transferurile nu se pot edita pe produse. Șterge transferul (se șterg ambele jumătăți) și creează-l din nou.",
        );
      }

      const beforeSnapshot = documentSnapshot(doc);
      const isSale = doc.type === "SALE";

      // Mutarea documentului în alt depozit: stocul se reversează în depozitul
      // vechi și se aplică în cel nou. Vânzările și retururile rămân pe loc —
      // acolo atârnă coada „De adus 110A" și legătura cu vânzarea sursă.
      let targetWarehouseId = doc.warehouseId;
      let movedTo: string | null = null;
      if (header.warehouseId && header.warehouseId !== doc.warehouseId) {
        if (doc.type !== "RECEIPT" && doc.type !== "ADJUSTMENT") {
          throw new Error(
            "Doar recepțiile și inventarele pot fi mutate în alt depozit. Șterge documentul și creează-l din nou.",
          );
        }
        const target = await tx.warehouse.findFirst({
          where: { id: header.warehouseId, active: true },
          select: { id: true, name: true },
        });
        if (!target) throw new Error("Depozitul ales nu există sau este dezactivat.");
        targetWarehouseId = target.id;
        movedTo = target.name;
      }

      // Doar ajustările pot avea linii negative (minus la inventar).
      if (doc.type !== "ADJUSTMENT" && lines.some((line) => line.quantity < 0)) {
        throw new Error("Cantitățile nu pot fi negative pe acest tip de document.");
      }

      const returnPriceByProduct = new Map<string, number | null>();
      const lineKey = (line: {
        productId: string | null;
        externalCode: string | null;
        externalName: string | null;
      }) =>
        line.productId
          ? `prod:${line.productId}`
          : `ext:${line.externalCode ?? ""}:${line.externalName ?? ""}`;

      if (doc.type === "RETURN") {
        if (!doc.sourceDocumentId) {
          throw new Error(
            "Returul nu mai are legătura cu vânzarea sursă și nu poate fi editat.",
          );
        }
        const lockedSale = await tx.$queryRaw<{ id: string }[]>`
          SELECT id FROM "StockDocument"
          WHERE id = ${doc.sourceDocumentId} AND type = 'SALE'
          FOR UPDATE`;
        if (lockedSale.length === 0) {
          throw new Error("Vânzarea sursă a returului nu mai există.");
        }
        const sourceSale = await tx.stockDocument.findUnique({
          where: { id: doc.sourceDocumentId },
          include: { lines: true },
        });
        if (!sourceSale || sourceSale.type !== "SALE") {
          throw new Error("Vânzarea sursă a returului nu mai există.");
        }
        if (sourceSale.warehouseId !== doc.warehouseId) {
          throw new Error("Returul și vânzarea sursă au locații diferite.");
        }
        if (documentDate && compareCalendarDays(documentDate, sourceSale.documentDate) < 0) {
          throw new Error(
            "Data returului nu poate fi înaintea datei vânzării.",
          );
        }

        const otherReturnLines = await tx.stockDocumentLine.findMany({
          where: {
            document: {
              type: "RETURN",
              sourceDocumentId: doc.sourceDocumentId,
              NOT: { id },
            },
          },
          select: { productId: true, externalCode: true, externalName: true, quantity: true },
        });
        const returnedElsewhere = new Map<string, number>();
        for (const line of otherReturnLines) {
          const key = lineKey(line);
          returnedElsewhere.set(key, (returnedElsewhere.get(key) ?? 0) + line.quantity);
        }
        const soldByKey = new Map<string, (typeof sourceSale.lines)[number]>();
        const soldQtyByKey = new Map<string, number>();
        for (const sLine of sourceSale.lines) {
          const key = lineKey(sLine);
          if (!soldByKey.has(key)) soldByKey.set(key, sLine);
          soldQtyByKey.set(key, (soldQtyByKey.get(key) ?? 0) + sLine.quantity);
        }
        for (const line of lines) {
          const key = lineKey(line);
          const sold = soldByKey.get(key);
          if (!sold) {
            throw new Error(
              "Un produs din retur nu face parte din vânzarea sursă.",
            );
          }
          const totalSold = soldQtyByKey.get(key) ?? sold.quantity;
          const available = totalSold - (returnedElsewhere.get(key) ?? 0);
          if (line.quantity > available) {
            throw new Error(
              `Cantitatea returnată depășește ce a rămas de returnat (${Math.max(available, 0)} din ${totalSold} vândute).`,
            );
          }
          returnPriceByProduct.set(
            key,
            sold.unitPriceEuro == null ? null : Number(sold.unitPriceEuro),
          );
        }
      }

      // O vânzare nu poate scădea sub cantitățile deja returnate.
      if (isSale) {
        const returnLines = await tx.stockDocumentLine.findMany({
          where: { document: { type: "RETURN", sourceDocumentId: id } },
          select: { productId: true, externalCode: true, externalName: true, quantity: true },
        });
        const returnedByLine = new Map<string, number>();
        for (const line of returnLines) {
          const key = lineKey(line);
          returnedByLine.set(key, (returnedByLine.get(key) ?? 0) + line.quantity);
        }
        for (const [key, returned] of returnedByLine) {
          const newQuantity = lines
            .filter((line) => lineKey(line) === key)
            .reduce((sum, line) => sum + line.quantity, 0);
          if (newQuantity < returned) {
            throw new Error(
              `Un produs are deja ${countOf(returned, "o bucată returnată", "bucăți returnate")}: cantitatea vândută nu poate scădea sub atât. Șterge întâi returul.`,
            );
          }
        }
      }

      // Sales AND returns carry the per-line price in unitPriceEuro (lei).
      const priceField = isSale || doc.type === "RETURN" ? "unitPriceEuro" : "unitCostLei";
      const existingCostByProduct = new Map(
        doc.lines.flatMap((line) =>
          line.productId && line.unitCostLei != null
            ? [[line.productId, Number(line.unitCostLei)] as const]
            : [],
        ),
      );
      const addedCatalogIds = isSale
        ? lines.flatMap((line) =>
            line.productId && !existingCostByProduct.has(line.productId)
              ? [line.productId]
              : [],
          )
        : [];
      if (addedCatalogIds.length > 0) {
        const addedProducts = await tx.product.findMany({
          where: { id: { in: addedCatalogIds } },
          select: { id: true, costLei: true },
        });
        for (const p of addedProducts) {
          if (p.costLei != null) existingCostByProduct.set(p.id, Number(p.costLei));
        }
      }
      // Ajustările (ex. inventar) au semne mixte pe linii — formularul trimite
      // diferența cu semn, așa cum e stocată. Restul documentelor sunt pozitive.
      const newLines = lines.map((line) => {
        return {
          ...line,
          price:
            doc.type === "RETURN"
              ? (returnPriceByProduct.get(lineKey(line)) ?? null)
              : line.price,
          signedQuantity: line.quantity,
        };
      });

      // 1. Replace lines (liniile externe n-au productId și nu ating stocul).
      await tx.stockDocumentLine.deleteMany({ where: { documentId: id } });
      await tx.stockDocumentLine.createMany({
        data: newLines.map((nl) => ({
          documentId: id,
          productId: nl.productId,
          externalName: nl.externalName,
          externalCode: nl.externalCode,
          externalSupplierId: nl.externalSupplierId,
          quantity: nl.signedQuantity,
          [priceField]: nl.price,
          ...(nl.productId
            ? isSale
              ? { unitCostLei: existingCostByProduct.get(nl.productId) ?? null }
              : {}
            : { unitCostLei: nl.externalCost }),
        })),
      });
      const total = Math.round(
        newLines.reduce((sum, nl) => sum + nl.quantity * (nl.price ?? 0), 0) * 100,
      ) / 100;

      // 2. Stocul, pe loturi: fiecare produs făcea până acum 3-4 drumuri
      // separate la Neon, iar documentele lungi treceau de limita tranzacției.
      // Efectul vechi se anulează, cel nou se aplică; când documentul rămâne în
      // același depozit cele două se însumează, deci un rând care coboară sub
      // zero doar între timp nu mai blochează editarea.
      const reversals = sumDeltasByProduct(
        doc.lines.flatMap((line) =>
          line.productId
            ? [{ productId: line.productId, quantity: isSale ? line.quantity : -line.quantity }]
            : [],
        ),
      );
      const applications = sumDeltasByProduct(
        newLines.flatMap((nl) =>
          nl.productId
            ? [{ productId: nl.productId, quantity: isSale ? -nl.quantity : nl.signedQuantity }]
            : [],
        ),
      );
      const touched = new Set(
        [...reversals, ...applications].map((delta) => delta.productId),
      );

      if (targetWarehouseId === doc.warehouseId) {
        const net = sumDeltasByProduct([...reversals, ...applications]);
        await ensureWarehouseStockRows(tx, [...touched], targetWarehouseId);
        await applyWarehouseStockDeltas(tx, targetWarehouseId, net);
      } else {
        // Mutare: marfa poate fi între timp plecată din depozitul vechi, iar
        // reversarea a avut dintotdeauna voie să-l ducă sub zero.
        await ensureWarehouseStockRows(tx, reversals.map((d) => d.productId), doc.warehouseId);
        await applyWarehouseStockDeltas(tx, doc.warehouseId, reversals, { allowNegative: true });
        await ensureWarehouseStockRows(tx, applications.map((d) => d.productId), targetWarehouseId);
        await applyWarehouseStockDeltas(tx, targetWarehouseId, applications);
      }

      // 3. Recepția editată rescrie costul produsului, ca la creare.
      // ponytail: rămâne linie cu linie — prețul se scrie per produs, cu reguli
      // proprii. Recepțiile de sute de linii cer întâi batching aici.
      if (doc.type === "RECEIPT") {
        const effectiveDate = documentDate ?? doc.documentDate;
        for (const nl of newLines) {
          if (nl.productId) {
            await applyReceiptCost(tx, nl.productId, nl.price, user, {
              documentDate: effectiveDate,
              excludeDocumentId: id,
            });
          }
        }
      }

      // 4. Stocul agregat al produselor atinse, într-un singur UPDATE.
      await syncProductAggregateStocks(tx, [...touched]);

      // 5. Header + total (lei).
      let partnerId: string | null | undefined = undefined;
      if (doc.type === "RECEIPT") {
        const mergedPartnerId = header.partnerId || null;
        const partner = mergedPartnerId
          ? await tx.partner.findUnique({
              where: { id: mergedPartnerId },
              select: { id: true, kind: true },
            })
          : null;
        partnerId = ensureSupplierPartner(partner, mergedPartnerId);
      } else if (doc.type === "SALE") {
        if (!header.partnerName) {
          if (doc.paymentMethod === "CREDIT" || doc.paymentMethod === "TRANSFER") {
            throw new Error(
              "Vânzarea este pe datorie sau transfer bancar și necesită un client.",
            );
          }
          if (theirsHeader.partnerName) partnerId = null;
        } else if (header.partnerName !== theirsHeader.partnerName) {
          const existingPartner = await tx.partner.findUnique({
            where: { name: header.partnerName },
            select: { id: true, kind: true },
          });
          if (existingPartner) {
            if (existingPartner.kind === "SUPPLIER") {
              await tx.partner.update({
                where: { id: existingPartner.id },
                data: { kind: "BOTH" },
              });
            }
            partnerId = existingPartner.id;
          } else {
            const createdPartner = await tx.partner.create({
              data: { name: header.partnerName, kind: "CUSTOMER" },
              select: { id: true },
            });
            partnerId = createdPartner.id;
          }
        }
      }

      const isInventoryDoc =
        doc.type === "ADJUSTMENT" &&
        !doc.transferGroupId &&
        (doc.notes ?? "").startsWith("Inventar");
      const normalizedNotes = isInventoryDoc
        ? header.notes
          ? header.notes.startsWith("Inventar")
            ? header.notes
            : `Inventar: ${header.notes}`
          : "Inventar"
        : header.notes || null;

      await tx.stockDocument.update({
        where: { id },
        data: {
          documentDate,
          notes: normalizedNotes,
          totalLei: total,
          totalEuro: null,
          warehouseId: targetWarehouseId,
          ...(partnerId !== undefined ? { partnerId } : {}),
        },
      });

      if (doc.type === "RETURN" && doc.sourceDocumentId) {
        await reconcileSaleRestockTasks(tx, doc.sourceDocumentId);
      }

      if (isSale && doc.warehouse.name === "Pavilion 110A") {
        await reconcileSaleRestockTasks(tx, id);
      }

      const updated = await tx.stockDocument.findUnique({
        where: { id },
        include: {
          lines: { include: { product: { select: { description: true, externalCode: true } } } },
          warehouse: { select: { name: true } },
          partner: { select: { name: true } },
        },
      });
      if (updated) {
        await logAuditRequired(tx, user, {
          action: "UPDATE",
          entity: "StockDocument",
          entityId: id,
          summary: `${TYPE_LABEL[doc.type] ?? doc.type} #${doc.number} editată (linii + antet)${movedTo ? `, mutată din ${doc.warehouse.name} în ${movedTo}` : ""}`,
          details: {
            before: beforeSnapshot,
            after: documentSnapshot(updated),
            ...(mergedWithOthers
              ? { merged: { conflicts: conflicts.map((conflict) => conflict.label) } }
              : {}),
          },
        });
      }
    // Fiecare linie face un tur spre Neon la reversare și la re-aplicare:
    // un inventar cu zeci de poziții trece lejer de cele 5 s implicite.
    }, DOCUMENT_TX_OPTIONS);

    revalidatePath("/crm", "layout");
    if (!mergedWithOthers) return { ok: true, message: "Document actualizat (linii + stoc)." };
    const overwritten =
      conflicts.length > 0
        ? ` La ${conflicts.length} ${conflicts.length === 1 ? "poziție ai" : "poziții ai"} suprascris valoarea celuilalt: ${conflicts
            .slice(0, 5)
            .map((conflict) => conflict.label)
            .join(", ")}${conflicts.length > 5 ? "…" : ""}.`
        : "";
    return {
      ok: true,
      message: `Document actualizat. Între timp l-a salvat și altcineva: modificările celuilalt au rămas, s-au aplicat doar ale tale.${overwritten}`,
    };
  } catch (error) {
    return fail(error);
  }
}
