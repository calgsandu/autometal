"use server";

import { revalidatePath } from "next/cache";
import { requireCurrentAppUser } from "@/lib/auth/access";
import { canWriteCatalog } from "@/lib/roles";
import { actionErrorMessage } from "@/lib/action-error";
import { prisma } from "@/lib/prisma";
import { lockRow } from "@/lib/lock-row";
import { parsePartnerForm } from "@/lib/partners/validate";
import { logAudit } from "@/lib/audit";
import { isDuplicateKeyError, readToken } from "@/lib/operations/idempotency";

export type PartnerActionState = {
  ok: boolean;
  message: string;
  /**
   * Partenerul tocmai creat. Dat doar la creare, ca selectul din care s-a
   * plecat (recepție, comandă externă, editare document) să-l poată alege
   * fără să aștepte `revalidatePath`.
   */
  created?: {
    id: string;
    name: string;
    discountPercent: number | null;
    idno: string | null;
    address: string | null;
  };
};

const INITIAL_ERROR: PartnerActionState = {
  ok: false,
  message: "Partenerul nu a putut fi salvat.",
};

async function requirePartnerWrite() {
  const appUser = await requireCurrentAppUser();
  if (!canWriteCatalog(appUser.role)) {
    throw new Error("Nu ai drepturi pentru administrarea partenerilor.");
  }
  return appUser;
}

export async function createPartnerAction(
  _state: PartnerActionState,
  formData: FormData,
): Promise<PartnerActionState> {
  try {
    const user = await requirePartnerWrite();
    const parsed = parsePartnerForm(formData);
    if (!parsed.ok) throw new Error(parsed.message);

    const existing = await prisma.partner.findFirst({
      where: {
        OR: [
          { name: { equals: parsed.data.name, mode: "insensitive" } },
          ...(parsed.data.idno ? [{ idno: parsed.data.idno }] : []),
        ],
      },
      select: { name: true, idno: true },
    });
    if (existing) {
      if (parsed.data.idno && existing.idno === parsed.data.idno) {
        throw new Error(`Există deja un partener cu IDNO ${parsed.data.idno} (${existing.name}).`);
      }
      throw new Error("Există deja un partener cu acest nume.");
    }

    const created = await prisma.partner.create({ data: parsed.data });
    await logAudit(prisma, user, {
      action: "CREATE",
      entity: "Partner",
      entityId: created.id,
      summary: `Partener adăugat: ${created.name} (${created.kind})`,
      details: parsed.data,
    });
    revalidatePath("/crm", "layout");
    return {
      ok: true,
      message: "Partenerul a fost adăugat.",
      created: {
        id: created.id,
        name: created.name,
        discountPercent: created.discountPercent === null ? null : Number(created.discountPercent),
        idno: created.idno,
        address: created.address,
      },
    };
  } catch (error) {
    return toActionError(error);
  }
}

export async function updatePartnerAction(
  _state: PartnerActionState,
  formData: FormData,
): Promise<PartnerActionState> {
  try {
    const user = await requirePartnerWrite();
    const id = readString(formData, "partnerId");
    if (!id) throw new Error("Lipsește partenerul pentru editare.");

    const parsed = parsePartnerForm(formData);
    if (!parsed.ok) throw new Error(parsed.message);

    const current = await prisma.partner.findUnique({
      where: { id },
      select: { id: true, name: true, kind: true, idno: true, discountPercent: true },
    });
    if (!current) throw new Error("Partenerul nu există.");

    const clash = await prisma.partner.findFirst({
      where: {
        NOT: { id },
        OR: [
          { name: { equals: parsed.data.name, mode: "insensitive" } },
          ...(parsed.data.idno ? [{ idno: parsed.data.idno }] : []),
        ],
      },
      select: { name: true, idno: true },
    });
    if (clash) {
      if (parsed.data.idno && clash.idno === parsed.data.idno) {
        throw new Error(`IDNO ${parsed.data.idno} aparține deja partenerului „${clash.name}”.`);
      }
      throw new Error("Există deja un partener cu acest nume.");
    }

    // Protejăm tranzițiile de tip (PartnerKind) care ar ascunde datorii sau ar rupe proforme/comenzi active.
    if (parsed.data.kind === "SUPPLIER" && current.kind !== "SUPPLIER") {
      const [salesCount, proformasCount, paymentsCount] = await Promise.all([
        prisma.stockDocument.count({ where: { partnerId: id, type: "SALE" } }),
        prisma.paymentAccount.count({ where: { partnerId: id } }),
        prisma.partnerPayment.count({ where: { partnerId: id } }),
      ]);
      if (salesCount + proformasCount + paymentsCount > 0) {
        throw new Error(
          "Partenerul are vânzări, proforme sau încasări ca client. Alege tipul „Furnizor și client”, nu doar „Furnizor”.",
        );
      }
    }
    if (parsed.data.kind === "CUSTOMER" && current.kind !== "CUSTOMER") {
      const [receiptsCount, ordersCount] = await Promise.all([
        prisma.stockDocument.count({ where: { partnerId: id, type: "RECEIPT" } }),
        prisma.externalOrder.count({ where: { supplierId: id } }),
      ]);
      if (receiptsCount + ordersCount > 0) {
        throw new Error(
          "Partenerul are recepții sau comenzi ca furnizor. Alege tipul „Furnizor și client”, nu doar „Client”.",
        );
      }
    }

    await prisma.partner.update({ where: { id }, data: parsed.data });
    await logAudit(prisma, user, {
      action: "UPDATE",
      entity: "Partner",
      entityId: id,
      summary: `Partener actualizat: ${parsed.data.name}`,
      details: { before: current, after: parsed.data },
    });
    revalidatePath("/crm", "layout");
    return { ok: true, message: "Partenerul a fost actualizat." };
  } catch (error) {
    return toActionError(error);
  }
}

export async function deletePartnerAction(
  _state: PartnerActionState,
  formData: FormData,
): Promise<PartnerActionState> {
  try {
    const user = await requirePartnerWrite();
    const id = readString(formData, "partnerId");
    if (!id) throw new Error("Lipsește partenerul.");

    const partner = await prisma.partner.findUnique({
      where: { id },
      select: { name: true, kind: true },
    });
    if (!partner) throw new Error("Partenerul nu există.");

    await prisma.$transaction(async (tx) => {
      await lockRow(tx, "Partner", id);
      const [documents, paymentAccounts, payments, externalOrders, externalLines] = await Promise.all([
        tx.stockDocument.count({ where: { partnerId: id } }),
        tx.paymentAccount.count({ where: { partnerId: id } }),
        tx.partnerPayment.count({ where: { partnerId: id } }),
        tx.externalOrder.count({ where: { supplierId: id } }),
        tx.stockDocumentLine.count({ where: { externalSupplierId: id } }),
      ]);
      const totalLinked = documents + paymentAccounts + payments + externalOrders + externalLines;
      if (totalLinked > 0) {
        throw new Error(
          `Partenerul are ${totalLinked} operațiuni/documente legate (vânzări, recepții, încasări, proforme sau comenzi) și nu poate fi șters.`,
        );
      }
      await tx.partner.delete({ where: { id } });
    });
    await logAudit(prisma, user, {
      action: "DELETE",
      entity: "Partner",
      entityId: id,
      summary: `Partener șters: ${partner.name}`,
    });
    revalidatePath("/crm", "layout");
    return { ok: true, message: "Partenerul a fost șters." };
  } catch (error) {
    return toActionError(error);
  }
}

/** Încasare de la client — scade din datoria lui. */
export async function registerPartnerPaymentAction(
  _state: PartnerActionState,
  formData: FormData,
): Promise<PartnerActionState> {
  try {
    const user = await requireCurrentAppUser();
    if (!canWriteCatalog(user.role)) {
      throw new Error("Nu ai drepturi pentru încasări.");
    }

    const token = readToken(formData);
    if (token) {
      const already = await prisma.partnerPayment.findUnique({
        where: { idempotencyKey: token },
        select: { amount: true },
      });
      if (already) {
        return { ok: true, message: `Încasarea de ${Number(already.amount)} lei era deja înregistrată.` };
      }
    }

    const partnerId = readString(formData, "partnerId");
    const raw = readString(formData, "amount").replace(",", ".");
    const amount = Number(raw);
    const notes = readString(formData, "notes") || null;
    const paidAtRaw = readString(formData, "paidAt");

    if (!partnerId) throw new Error("Partener lipsă.");
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error("Suma încasată trebuie să fie mai mare decât zero.");
    }
    const paidAt = paidAtRaw ? new Date(`${paidAtRaw}T12:00:00`) : new Date();
    if (Number.isNaN(paidAt.getTime())) throw new Error("Data încasării nu este validă.");

    const partner = await prisma.partner.findUnique({
      where: { id: partnerId },
      select: { id: true, name: true },
    });
    if (!partner) throw new Error("Partenerul nu există.");

    const payment = await prisma.partnerPayment.create({
      data: { partnerId, amount, paidAt, notes, idempotencyKey: token },
    });
    await logAudit(prisma, user, {
      action: "CREATE",
      entity: "PartnerPayment",
      entityId: payment.id,
      summary: `Încasare ${amount} lei de la ${partner.name}`,
      details: { partnerId, amount, paidAt: paidAt.toISOString(), notes },
    });

    revalidatePath("/crm", "layout");
    return { ok: true, message: `Încasare de ${amount} lei înregistrată.` };
  } catch (error) {
    return toActionError(error);
  }
}

/**
 * Ștergerea unei încasări tastate greșit.
 *
 * `PartnerPayment` era create-only: o sumă greșită rămânea pe veci în soldul
 * clientului, fără nicio cale de îndreptare. Ștergerea trece prin audit, cu
 * suma și data în detalii, ca urma să nu se piardă odată cu rândul.
 *
 * Rambursările scrise automat de anularea unui cont de plată NU se șterg de
 * aici: ele își au perechea în contul anulat, iar dispariția lor ar lăsa
 * încasarea contului atârnată.
 */
export async function deletePartnerPaymentAction(
  _state: PartnerActionState,
  formData: FormData,
): Promise<PartnerActionState> {
  try {
    const user = await requireCurrentAppUser();
    if (!canWriteCatalog(user.role)) {
      throw new Error("Nu ai drepturi pentru încasări.");
    }

    const id = readString(formData, "paymentId");
    if (!id) throw new Error("Încasare lipsă.");

    const payment = await prisma.partnerPayment.findUnique({
      where: { id },
      select: {
        amount: true,
        paidAt: true,
        notes: true,
        idempotencyKey: true,
        partner: { select: { id: true, name: true } },
      },
    });
    if (!payment) throw new Error("Încasarea nu există.");
    if (payment.idempotencyKey?.startsWith("payment-account")) {
      throw new Error(
        "Mișcarea vine dintr-un cont de plată. Corectează contul, nu încasarea.",
      );
    }

    await prisma.partnerPayment.delete({ where: { id } });
    await logAudit(prisma, user, {
      action: "DELETE",
      entity: "PartnerPayment",
      entityId: id,
      summary: `Încasare de ${Number(payment.amount)} lei ștearsă de la ${payment.partner.name}`,
      details: {
        partnerId: payment.partner.id,
        amount: Number(payment.amount),
        paidAt: payment.paidAt.toISOString(),
        notes: payment.notes,
      },
    });

    revalidatePath("/crm", "layout");
    return { ok: true, message: "Încasarea a fost ștearsă." };
  } catch (error) {
    return toActionError(error);
  }
}

function readString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function toActionError(error: unknown): PartnerActionState {
  // Aceeași încasare trimisă de două ori în paralel: baza a respins-o pe a doua.
  if (isDuplicateKeyError(error)) {
    return { ok: true, message: "Încasarea era deja înregistrată." };
  }
  return { ok: false, message: actionErrorMessage(error, INITIAL_ERROR.message) };
}
