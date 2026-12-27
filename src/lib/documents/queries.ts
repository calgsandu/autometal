import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import type { SalePaymentMethod, StockDocumentType } from "@/generated/prisma/enums";

export type DocumentsSearchParams = {
  /** Căutare rapidă (#număr, serie factură, notițe, cod/piesă). */
  q?: string;
  /** Tip document: RECEIPT / SALE / RETURN / ADJUSTMENT. */
  dtype?: string;
  /** Filtru depozit (id). */
  wh?: string;
  /** Filtru metodă de plată: CASH / CARD / CREDIT / TRANSFER / NONE. */
  pay?: string;
  /** Filtru partener (id). */
  partner?: string;
  /** Interval de date (YYYY-MM-DD). */
  from?: string;
  to?: string;
  /** Pagina curentă. */
  dpage?: string;
};

const PAGE_SIZE = 50;
const TYPES = new Set(["RECEIPT", "SALE", "RETURN", "ADJUSTMENT"]);
const PAY_METHODS = new Set(["CASH", "CARD", "CREDIT", "TRANSFER"]);

function parseDay(value: string | undefined) {
  if (!value) return null;
  const parsed = new Date(`${value}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/** Documente de stoc cu filtre (căutare/tip/depozit/plată/partener/dată) și paginare. */
export async function getDocumentsData(params: DocumentsSearchParams = {}) {
  const where: Prisma.StockDocumentWhereInput = {};
  const q = params.q?.trim() ?? "";
  const dtype = params.dtype && TYPES.has(params.dtype) ? (params.dtype as StockDocumentType) : undefined;
  if (params.wh) where.warehouseId = params.wh;
  if (params.partner) where.partnerId = params.partner;
  if (params.pay === "NONE") {
    where.paymentMethod = null;
    where.type = "SALE";
  } else if (params.pay && PAY_METHODS.has(params.pay)) {
    where.paymentMethod = params.pay as SalePaymentMethod;
  }

  if (q) {
    const cleanNum = q.replace(/^#/, "").trim();
    const docNum = /^\d+$/.test(cleanNum) ? Number(cleanNum) : null;
    where.OR = [
      ...(docNum !== null ? [{ number: docNum }] : []),
      { externalNumber: { contains: q, mode: "insensitive" } },
      { notes: { contains: q, mode: "insensitive" } },
      { partner: { name: { contains: q, mode: "insensitive" } } },
      {
        lines: {
          some: {
            OR: [
              { externalCode: { contains: q, mode: "insensitive" } },
              { externalName: { contains: q, mode: "insensitive" } },
              { product: { externalCode: { contains: q, mode: "insensitive" } } },
              { product: { alternativeCode: { contains: q, mode: "insensitive" } } },
              { product: { description: { contains: q, mode: "insensitive" } } },
            ],
          },
        },
      },
    ];
  }

  const from = parseDay(params.from);
  const toDay = parseDay(params.to);
  if (from || toDay) {
    const to = toDay ? new Date(toDay.getTime() + 24 * 60 * 60 * 1000 - 1) : undefined;
    where.documentDate = { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) };
  }

  const pageRaw = Number(params.dpage ?? 1);
  const requestedPage = Number.isInteger(pageRaw) && pageRaw >= 1 ? pageRaw : 1;
  // Câte sunt din fiecare tip, după celelalte filtre: numerele de pe taburi.
  const byType = await prisma.stockDocument.groupBy({ by: ["type"], where, _count: true });
  const counts = Object.fromEntries(byType.map((row) => [row.type, row._count])) as Partial<Record<StockDocumentType, number>>;
  const total = dtype ? (counts[dtype] ?? 0) : byType.reduce((sum, row) => sum + row._count, 0);
  const pageCount = Math.max(Math.ceil(total / PAGE_SIZE), 1);
  const page = Math.min(requestedPage, pageCount);

  const [documents, months, partners, warehouses] = await Promise.all([
    prisma.stockDocument.findMany({
      where: dtype ? { AND: [where, { type: dtype }] } : where,
      orderBy: [{ documentDate: "desc" }, { number: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        warehouse: true,
        partner: true,
        _count: { select: { lines: true } },
        lines: {
          orderBy: { createdAt: "asc" },
          include: {
            product: {
              select: {
                id: true,
                description: true,
                externalCode: true,
                fitment: {
                  select: {
                    yearStart: true,
                    yearEnd: true,
                    yearOpenEnded: true,
                    carModel: { select: { name: true, brand: { select: { name: true } } } },
                  },
                },
              },
            },
          },
        },
      },
    }),
    prisma.$queryRaw<{ month: string; count: number }[]>`
      SELECT to_char("documentDate" AT TIME ZONE 'UTC' AT TIME ZONE 'Europe/Chisinau', 'YYYY-MM') AS month, COUNT(*)::int AS count
        FROM "StockDocument" GROUP BY 1 ORDER BY 1 DESC LIMIT 12`,
    prisma.partner.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, kind: true },
    }),
    prisma.warehouse.findMany({
      where: { active: true },
      orderBy: [{ isDefault: "desc" }, { name: "asc" }],
      select: { id: true, name: true },
    }),
  ]);

  return {
    documents,
    counts,
    /** Ultimele luni cu documente, de la cea mai veche. */
    months: months.toReversed(),
    total,
    page,
    pageSize: PAGE_SIZE,
    pageCount,
    partners,
    warehouses,
    filters: {
      q,
      dtype: dtype ?? "",
      wh: params.wh ?? "",
      pay: params.pay ?? "",
      partner: params.partner ?? "",
      from: params.from ?? "",
      to: params.to ?? "",
    },
  };
}

export type DocumentsData = Awaited<ReturnType<typeof getDocumentsData>>;
export type DocumentRow = DocumentsData["documents"][number];
