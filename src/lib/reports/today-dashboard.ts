import { prisma } from "@/lib/prisma";
import { getDailySales, usualDayLei } from "@/lib/reports/daily-sales";
import { getDayCloseData, type DayCloseData } from "@/lib/reports/day-close";
import { getPartnerBalances } from "@/lib/partners/debt";
import { formatDateInputValue } from "@/lib/operations/date-input";
import { canReviewOperations, canWriteCatalog } from "@/lib/roles";
import type { AppRole } from "@/generated/prisma/enums";

export type TodayDebtor = {
  id: string;
  name: string;
  phone: string | null;
  debtLei: number;
};

export type TodayArrivedOrder = {
  id: string;
  number: number;
  customerName: string;
  customerPhone: string | null;
  partCode: string | null;
  partDescription: string;
  quantity: number;
  quotedPriceLei: number | null;
};

export type TodayActionableProforma = {
  id: string;
  number: number;
  customerName: string;
  totalGrossLei: number;
  dueDate: Date | null;
  paidAt: Date | null;
  fulfilledAt: Date | null;
};

export type TodayPendingItem = {
  id: string;
  kind: "SALE" | "PAYMENT_ACCOUNT_FULFILLMENT";
  status: "PENDING" | "REJECTED" | "APPROVED";
  summary: string;
  requestedByName: string | null;
  reviewNote: string | null;
  createdAt: Date;
  reviewedAt: Date | null;
};

export async function getTodayDashboardData(user: {
  id: string;
  role: AppRole;
  name: string | null;
}) {
  const canModify = canWriteCatalog(user.role);
  const canReview = canReviewOperations(user.role);
  const todayKey = formatDateInputValue(new Date());
  const todayStart = new Date(`${todayKey}T00:00:00`);
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [
    dayClose,
    pendingApprovalsCount,
    pendingApprovals,
    myOperations,
    arrivedOrders,
    orderCountsByStatus,
    paidUnfulfilledProformas,
    overdueProformas,
    unpaidProformasCount,
    partnerBalances,
    restockProducts,
    lowStockRows,
    lastDays,
  ] = await Promise.all([
    getDayCloseData(todayKey),

    canReview
      ? prisma.pendingOperation.count({ where: { status: "PENDING" } })
      : Promise.resolve(0),

    canReview
      ? prisma.pendingOperation.findMany({
          where: { status: "PENDING" },
          orderBy: { createdAt: "asc" },
          take: 5,
          select: {
            id: true,
            kind: true,
            status: true,
            summary: true,
            requestedByName: true,
            requestedByEmail: true,
            reviewNote: true,
            createdAt: true,
            reviewedAt: true,
          },
        })
      : Promise.resolve([]),

    !canReview
      ? prisma.pendingOperation.findMany({
          where: {
            requestedById: user.id,
            OR: [
              { status: "PENDING" },
              { status: "REJECTED", reviewedAt: { gte: sevenDaysAgo } },
            ],
          },
          orderBy: { createdAt: "desc" },
          take: 6,
          select: {
            id: true,
            kind: true,
            status: true,
            summary: true,
            requestedByName: true,
            requestedByEmail: true,
            reviewNote: true,
            createdAt: true,
            reviewedAt: true,
          },
        })
      : Promise.resolve([]),

    prisma.externalOrder.findMany({
      where: { status: "RECEPTIONAT" },
      orderBy: { updatedAt: "asc" },
      take: 6,
    }),

    prisma.externalOrder.groupBy({
      by: ["status"],
      where: {
        status: { in: ["CERERE", "OFERTAT", "CONFIRMAT", "RECEPTIONAT"] },
      },
      _count: true,
    }),

    prisma.paymentAccount.findMany({
      where: {
        status: "ISSUED",
        paidAt: { not: null },
        fulfilledAt: null,
      },
      orderBy: { paidAt: "asc" },
      take: 5,
      select: {
        id: true,
        number: true,
        customerName: true,
        totalGross: true,
        dueDate: true,
        paidAt: true,
        fulfilledAt: true,
      },
    }),

    prisma.paymentAccount.findMany({
      where: {
        status: "ISSUED",
        paidAt: null,
        dueDate: { lt: todayStart },
      },
      orderBy: { dueDate: "asc" },
      take: 5,
      select: {
        id: true,
        number: true,
        customerName: true,
        totalGross: true,
        dueDate: true,
        paidAt: true,
        fulfilledAt: true,
      },
    }),

    prisma.paymentAccount.count({
      where: { status: "ISSUED", paidAt: null },
    }),

    canModify ? getPartnerBalances() : Promise.resolve(new Map<string, number>()),

    canModify
      ? // Pe piese, ca în meniu și în listă: aceeași piesă vândută de două ori e un singur rând.
        prisma.restockTask.groupBy({
          by: ["productId"],
          where: { status: "PENDING", warehouse: { name: "Pavilion 110A" } },
          _sum: { quantity: true },
        })
      : [],

    canModify
      ? prisma.$queryRaw<{ cnt: number }[]>`
          SELECT COUNT(*)::int AS cnt
          FROM "Product"
          WHERE COALESCE(stock, 0) <= COALESCE("minStock", 3)`
      : Promise.resolve([{ cnt: 0 }]),

    canModify
      ? getDailySales(new Date(todayStart.getTime() - 30 * 24 * 60 * 60 * 1000), todayStart)
      : Promise.resolve([]),
  ]);

  let totalReceivablesLei = 0;
  let debtorsCount = 0;
  let topDebtors: TodayDebtor[] = [];

  if (canModify && partnerBalances.size > 0) {
    const positiveEntries = [...partnerBalances.entries()]
      .filter(([, amount]) => amount > 0.01)
      .sort((a, b) => b[1] - a[1]);

    debtorsCount = positiveEntries.length;
    totalReceivablesLei = positiveEntries.reduce((sum, [, amount]) => sum + amount, 0);

    const topIds = positiveEntries.slice(0, 5).map(([id]) => id);
    if (topIds.length > 0) {
      const partners = await prisma.partner.findMany({
        where: { id: { in: topIds } },
        select: { id: true, name: true, phone: true },
      });
      const partnerById = new Map(partners.map((p) => [p.id, p]));
      topDebtors = topIds
        .map((id) => {
          const p = partnerById.get(id);
          if (!p) return null;
          return {
            id: p.id,
            name: p.name,
            phone: p.phone,
            debtLei: partnerBalances.get(id) ?? 0,
          };
        })
        .filter((item): item is TodayDebtor => item !== null);
    }
  }

  const orderStatusCount = (status: "CERERE" | "OFERTAT" | "CONFIRMAT" | "RECEPTIONAT") =>
    orderCountsByStatus.find((row) => row.status === status)?._count ?? 0;

  return {
    todayKey,
    canModify,
    canReview,
    dayClose: dayClose as DayCloseData,
    /** Media zilelor cu vânzări din ultimele 30; null cât timp sunt prea puține. */
    usualDayLei: usualDayLei(lastDays, todayKey),
    pendingApprovalsCount,
    pendingApprovals: pendingApprovals.map(
      (row): TodayPendingItem => ({
        id: row.id,
        kind: row.kind,
        status: row.status,
        summary: row.summary,
        requestedByName: row.requestedByName || row.requestedByEmail,
        reviewNote: row.reviewNote,
        createdAt: row.createdAt,
        reviewedAt: row.reviewedAt,
      }),
    ),
    myOperations: myOperations.map(
      (row): TodayPendingItem => ({
        id: row.id,
        kind: row.kind,
        status: row.status,
        summary: row.summary,
        requestedByName: row.requestedByName || row.requestedByEmail,
        reviewNote: row.reviewNote,
        createdAt: row.createdAt,
        reviewedAt: row.reviewedAt,
      }),
    ),
    externalOrders: {
      arrivedCount: orderStatusCount("RECEPTIONAT"),
      toQuoteCount: orderStatusCount("CERERE") + orderStatusCount("OFERTAT"),
      inTransitCount: orderStatusCount("CONFIRMAT"),
      arrived: arrivedOrders.map(
        (order): TodayArrivedOrder => ({
          id: order.id,
          number: order.number,
          customerName: order.customerName,
          customerPhone: order.customerPhone,
          partCode: order.productCode,
          partDescription: order.productName,
          quantity: order.quantity,
          quotedPriceLei: order.salePriceLei != null ? Number(order.salePriceLei) : null,
        }),
      ),
    },
    proformas: {
      unpaidCount: unpaidProformasCount,
      paidUnfulfilled: paidUnfulfilledProformas.map(
        (acc): TodayActionableProforma => ({
          id: acc.id,
          number: acc.number,
          customerName: acc.customerName,
          totalGrossLei: Number(acc.totalGross),
          dueDate: acc.dueDate,
          paidAt: acc.paidAt,
          fulfilledAt: acc.fulfilledAt,
        }),
      ),
      overdue: overdueProformas.map(
        (acc): TodayActionableProforma => ({
          id: acc.id,
          number: acc.number,
          customerName: acc.customerName,
          totalGrossLei: Number(acc.totalGross),
          dueDate: acc.dueDate,
          paidAt: acc.paidAt,
          fulfilledAt: acc.fulfilledAt,
        }),
      ),
    },
    receivables: {
      totalLei: Math.round(totalReceivablesLei * 100) / 100,
      debtorsCount,
      topDebtors,
    },
    inventory: {
      restockProductsCount: restockProducts.length,
      restockPiecesCount: restockProducts.reduce((sum, product) => sum + (product._sum.quantity ?? 0), 0),
      lowStockCount: lowStockRows[0]?.cnt ?? 0,
    },
  };
}

export type TodayDashboardData = Awaited<ReturnType<typeof getTodayDashboardData>>;
