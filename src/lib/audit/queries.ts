import { Prisma } from "@/generated/prisma/client";
import type { AuditAction } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { pendingSaleCustomerName } from "@/lib/pending-operations/display";
import { parsePendingOperationPayload } from "@/lib/pending-operations/payload";
import { vehicleName } from "@/lib/catalog/vehicle-label";

export type AuditSearchParams = {
  /** Filtrează după document (entityId). */
  doc?: string;
  /** Filtrează după acțiune: CREATE / UPDATE / DELETE. */
  act?: string;
  /** Filtrează după entitate: StockDocument, Product, Partner etc. */
  ent?: string;
  /** O singură zi din jurnal (YYYY-MM-DD, ora Chișinăului). */
  zi?: string;
  /** Căutare text în rezumat și utilizator. */
  q?: string;
  /** Pagina curentă (1-indexed). */
  page?: string;
};

const ACTIONS = new Set(["CREATE", "UPDATE", "DELETE"]);
/** Tot ce intră în jurnal, cu numele pe care îl știe omul. */
export const AUDIT_ENTITIES: Record<string, string> = {
  StockDocument: "Document de stoc",
  Product: "Produs",
  Partner: "Partener",
  PartnerPayment: "Încasare datorie",
  PaymentAccount: "Proformă",
  ExternalOrder: "Comandă la furnizor",
  PendingOperation: "Cerere de aprobare",
  AppUser: "Utilizator",
  TwoFactorCredential: "Autentificare în doi pași",
  Warehouse: "Depozit",
  Brand: "Marcă",
  CarModel: "Model auto",
  ProductType: "Tip de piesă",
  VehicleFitment: "Compatibilitate",
  // Module scoase între timp; intrările lor vechi rămân în jurnal.
  Expense: "Cheltuială",
  MoneyMovement: "Mișcare de bani",
};
const AUDIT_PAGE_SIZE = 100;
/** Ziua intrării, după ora Chișinăului. Ca text: o zi scrisă greșit în adresă nu găsește nimic, în loc să dea eroare. */
const AUDIT_DAY = Prisma.sql`to_char("createdAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Europe/Chisinau', 'YYYY-MM-DD')`;

function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, "\\$&");
}

/**
 * Ultimele intrări din jurnal, cele mai noi primele.
 *
 * `details` (snapshot-ul complet al documentului) NU se citește aici: pe 200 de
 * rânduri însemna ~9 MB de JSON și 7-17 s doar transfer. Lista are nevoie doar
 * de trei indicii derivate din el, calculate în SQL; conținutul se cere la
 * cerere, când omul deschide „Vezi detalii" (`getAuditEntryDetails`).
 */
export async function getAuditData(params: AuditSearchParams = {}) {
  const action = params.act && ACTIONS.has(params.act) ? (params.act as "CREATE" | "UPDATE" | "DELETE") : undefined;
  const entity = params.ent && Object.hasOwn(AUDIT_ENTITIES, params.ent) ? params.ent : undefined;
  const day = params.zi || undefined;
  const q = params.q?.trim() || undefined;
  const requestedPage = Math.max(Number.parseInt(params.page ?? "1", 10) || 1, 1);

  const conditions: Prisma.Sql[] = [];
  if (params.doc) conditions.push(Prisma.sql`"entityId" = ${params.doc}`);
  if (day) conditions.push(Prisma.sql`${AUDIT_DAY} = ${day}`);
  if (entity) conditions.push(Prisma.sql`entity = ${entity}`);
  if (q) {
    const pattern = `%${escapeLike(q)}%`;
    conditions.push(
      Prisma.sql`(summary ILIKE ${pattern} ESCAPE '\\' OR COALESCE("userName", '') ILIKE ${pattern} ESCAPE '\\' OR COALESCE("userEmail", '') ILIKE ${pattern} ESCAPE '\\')`,
    );
  }
  const whereOf = (list: Prisma.Sql[]) => (list.length > 0 ? Prisma.sql`WHERE ${Prisma.join(list, " AND ")}` : Prisma.empty);
  const where = whereOf(action ? [...conditions, Prisma.sql`action = ${action}::"AuditAction"`] : conditions);

  const [countRows, days, restorable] = await Promise.all([
    prisma.$queryRaw<{ action: AuditAction; cnt: number }[]>`
      SELECT action::text AS action, COUNT(*)::int AS cnt FROM "AuditLog" ${whereOf(conditions)} GROUP BY 1`,
    // ponytail: parcurge tot jurnalul; un index pe expresia zilei când trece de sute de mii de rânduri.
    prisma.$queryRaw<{ day: string; total: number; deleted: number }[]>`
      SELECT ${AUDIT_DAY} AS day, COUNT(*)::int AS total,
             COUNT(*) FILTER (WHERE action = 'DELETE')::int AS deleted
        FROM "AuditLog" GROUP BY 1 ORDER BY 1 DESC LIMIT 28`,
    prisma.$queryRaw<{ cnt: number }[]>`
      SELECT COUNT(*)::int AS cnt FROM "AuditLog"
       WHERE action = 'DELETE' AND entity = 'StockDocument'
         AND (details -> 'deleted') IS NOT NULL AND details ->> 'restoredDocumentId' IS NULL`,
  ]);
  const counts = Object.fromEntries(countRows.map((row) => [row.action, row.cnt])) as Partial<Record<AuditAction, number>>;
  const total = action ? (counts[action] ?? 0) : countRows.reduce((sum, row) => sum + row.cnt, 0);
  const pageCount = Math.max(Math.ceil(total / AUDIT_PAGE_SIZE), 1);
  const page = Math.min(requestedPage, pageCount);
  const offset = (page - 1) * AUDIT_PAGE_SIZE;

  const entries = await prisma.$queryRaw<AuditListRow[]>`
    SELECT id, "userName", "userEmail", action::text AS action, entity, "entityId",
           summary, "createdAt",
           (details -> 'deleted') IS NOT NULL AS "hasDeletedSnapshot",
           details ->> 'restoredDocumentId' AS "restoredDocumentId",
           details IS NOT NULL AS "hasDetails"
      FROM "AuditLog"
      ${where}
     ORDER BY "createdAt" DESC
     LIMIT ${AUDIT_PAGE_SIZE}
     OFFSET ${offset}`;

  return {
    entries,
    total,
    page,
    pageSize: AUDIT_PAGE_SIZE,
    pageCount,
    /** Câte creări, editări și ștergeri trec de celelalte filtre. */
    counts,
    /** Ultimele zile în care s-a lucrat, de la cea mai veche. */
    days: days.toReversed(),
    /** Documente șterse care încă se pot aduce înapoi, din tot jurnalul. */
    restorable: restorable[0]?.cnt ?? 0,
    filters: { doc: params.doc, act: action, ent: entity, zi: day, q },
  };
}

export type AuditListRow = {
  id: string;
  userName: string | null;
  userEmail: string | null;
  action: AuditAction;
  entity: string;
  entityId: string | null;
  summary: string;
  createdAt: Date;
  hasDeletedSnapshot: boolean;
  restoredDocumentId: string | null;
  hasDetails: boolean;
};

/** Snapshot-ul unei intrări, cerut doar când se deschide „Vezi detalii". */
export async function getAuditEntryDetails(id: string) {
  const entry = await prisma.auditLog.findUnique({
    where: { id },
    select: { details: true },
  });
  return entry?.details ?? null;
}

export type AuditData = Awaited<ReturnType<typeof getAuditData>>;
export type AuditRow = AuditData["entries"][number];

/** Câte cereri de stoc așteaptă decizia directorului (badge nav). */
export function getPendingApprovalCount() {
  return prisma.pendingOperation.count({ where: { status: "PENDING" } });
}

/** Cereri în așteptare și ultimele decizii, cu detalii lizibile pentru UI. */
export async function getApprovalsData() {
  const [pendingRows, rejectedRows, approvedRows] = await Promise.all([
    prisma.pendingOperation.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "asc" },
      take: 200,
    }),
    prisma.pendingOperation.findMany({
      where: { status: "REJECTED" },
      orderBy: { reviewedAt: "desc" },
      take: 100,
    }),
    prisma.pendingOperation.findMany({
      where: { status: "APPROVED" },
      orderBy: { reviewedAt: "desc" },
      take: 100,
    }),
  ]);

  const allRows = [...pendingRows, ...rejectedRows, ...approvedRows];
  const parsed = allRows.map((row) => ({
    row,
    operation: parsePendingOperationPayload(row.kind, row.payload),
  }));

  const warehouseIds = new Set<string>();
  const partnerIds = new Set<string>();
  const productIds = new Set<string>();
  const accountIds = new Set<string>();
  for (const entry of parsed) {
    if (entry.operation.kind === "SALE") {
      warehouseIds.add(entry.operation.payload.warehouseId);
      if (entry.operation.payload.partnerId) {
        partnerIds.add(entry.operation.payload.partnerId);
      }
      for (const line of entry.operation.payload.lines) {
        if (line.productId) productIds.add(line.productId);
      }
    } else {
      accountIds.add(entry.operation.payload.paymentAccountId);
    }
  }

  const [warehouses, partners, products, accounts] = await Promise.all([
    prisma.warehouse.findMany({
      where: { id: { in: [...warehouseIds] } },
      select: { id: true, name: true },
    }),
    prisma.partner.findMany({
      where: { id: { in: [...partnerIds] } },
      select: { id: true, name: true },
    }),
    prisma.product.findMany({
      where: { id: { in: [...productIds] } },
      select: {
        id: true,
        externalCode: true,
        description: true,
        salePriceLei: true,
        costLei: true,
        warehouseStocks: { select: { warehouseId: true, quantity: true } },
        fitment: { include: { carModel: { include: { brand: true } } } },
      },
    }),
    prisma.paymentAccount.findMany({
      where: { id: { in: [...accountIds] } },
      select: {
        id: true,
        number: true,
        customerName: true,
        totalGross: true,
        warehouseId: true,
        warehouse: { select: { name: true } },
        lines: {
          select: {
            productId: true,
            productCode: true,
            description: true,
            quantity: true,
            unitPriceGross: true,
            product: {
              select: {
                salePriceLei: true,
                costLei: true,
                warehouseStocks: { select: { warehouseId: true, quantity: true } },
                fitment: { include: { carModel: { include: { brand: true } } } },
              },
            },
          },
        },
      },
    }),
  ]);

  const warehouseById = new Map(warehouses.map((row) => [row.id, row.name]));
  const partnerById = new Map(partners.map((row) => [row.id, row.name]));
  const productById = new Map(products.map((row) => [row.id, row]));
  const accountById = new Map(accounts.map((row) => [row.id, row]));

  const hydrated = parsed.map(({ row, operation }) => {
    if (operation.kind === "SALE") {
      const payload = operation.payload;
      return {
        ...row,
        details: {
          kind: "SALE" as const,
          warehouseName:
            warehouseById.get(payload.warehouseId) ?? "Locație indisponibilă",
          customerName: pendingSaleCustomerName(payload, partnerById),
          documentDate: payload.documentDate,
          notes: payload.notes,
          externalNumber: payload.externalNumber,
          discountPercent: payload.discountPercent,
          cashRegistered: payload.cashRegistered,
          paymentMethod: payload.paymentMethod,
          totalLei: payload.lines.reduce(
            (total, line) => total + line.quantity * line.unitPriceLei,
            0,
          ),
          lines: payload.lines.map((line) => {
            const product = line.productId ? productById.get(line.productId) : null;
            const availableStock = product
              ? (product.warehouseStocks.find((ws) => ws.warehouseId === payload.warehouseId)?.quantity ?? 0)
              : null;
            return {
              productId: line.productId,
              code: product ? product.externalCode : (line.externalCode ?? null),
              name: product?.description ?? line.externalName ?? "Produs indisponibil",
              car: vehicleName(product?.fitment),
              quantity: line.quantity,
              unitPriceLei: line.unitPriceLei,
              catalogPriceLei: product?.salePriceLei != null ? Number(product.salePriceLei) : null,
              costLei: product?.costLei != null ? Number(product.costLei) : line.unitCostLei,
              availableStock,
            };
          }),
        },
      };
    }

    const account = accountById.get(operation.payload.paymentAccountId);
    return {
      ...row,
      details: {
        kind: "PAYMENT_ACCOUNT_FULFILLMENT" as const,
        paymentAccountId: operation.payload.paymentAccountId,
        accountNumber: account?.number ?? null,
        customerName: account?.customerName ?? "Cont indisponibil",
        warehouseName: account?.warehouse.name ?? "Locație indisponibilă",
        totalLei: Number(account?.totalGross ?? 0),
        lines:
          account?.lines.map((line) => ({
            productId: line.productId,
            code: line.productCode,
            name: line.description,
            car: vehicleName(line.product?.fitment),
            quantity: line.quantity,
            unitPriceLei: Number(line.unitPriceGross),
            catalogPriceLei:
              line.product?.salePriceLei != null ? Number(line.product.salePriceLei) : null,
            costLei: line.product?.costLei != null ? Number(line.product.costLei) : null,
            availableStock:
              line.product && account
                ? (line.product.warehouseStocks.find((ws) => ws.warehouseId === account.warehouseId)?.quantity ?? 0)
                : null,
          })) ?? [],
      },
    };
  });

  const byId = new Map(hydrated.map((row) => [row.id, row]));
  return {
    pending: pendingRows.map((row) => byId.get(row.id)!),
    rejected: rejectedRows.map((row) => byId.get(row.id)!),
    approved: approvedRows.map((row) => byId.get(row.id)!),
  };
}

export type ApprovalsData = Awaited<ReturnType<typeof getApprovalsData>>;
