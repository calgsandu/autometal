import { prisma } from "@/lib/prisma";
import type { ExternalOrderStatus } from "@/generated/prisma/enums";

/** Statusurile finale nu mai apar în lista activă, doar în arhivă. */
export const FINAL_STATUSES: readonly ExternalOrderStatus[] = ["LIVRAT", "ANULAT"];

export type ExternalOrderRow = {
  id: string;
  number: number;
  status: ExternalOrderStatus;
  customerName: string;
  customerPhone: string | null;
  productName: string;
  productCode: string | null;
  quantity: number;
  supplierId: string | null;
  supplierName: string | null;
  supplierPriceLei: number | null;
  salePriceLei: number | null;
  offerValidUntil: Date | null;
  notes: string | null;
  saleDocumentId: string | null;
  createdAt: Date;
  deliveredAt: Date | null;
};

export type ExternalOrdersData = {
  active: ExternalOrderRow[];
  archive: ExternalOrderRow[];
  suppliers: { id: string; name: string }[];
};

function mapRow(order: {
  id: string;
  number: number;
  status: ExternalOrderStatus;
  customerName: string;
  customerPhone: string | null;
  productName: string;
  productCode: string | null;
  quantity: number;
  supplierId: string | null;
  supplier: { name: string } | null;
  supplierPriceLei: { toString(): string } | null;
  salePriceLei: { toString(): string } | null;
  offerValidUntil: Date | null;
  notes: string | null;
  saleDocumentId: string | null;
  createdAt: Date;
  deliveredAt: Date | null;
}): ExternalOrderRow {
  return {
    id: order.id,
    number: order.number,
    status: order.status,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    productName: order.productName,
    productCode: order.productCode,
    quantity: order.quantity,
    supplierId: order.supplierId,
    supplierName: order.supplier?.name ?? null,
    supplierPriceLei: order.supplierPriceLei != null ? Number(order.supplierPriceLei) : null,
    salePriceLei: order.salePriceLei != null ? Number(order.salePriceLei) : null,
    offerValidUntil: order.offerValidUntil,
    notes: order.notes,
    saleDocumentId: order.saleDocumentId,
    createdAt: order.createdAt,
    deliveredAt: order.deliveredAt,
  };
}

export async function getExternalOrdersData(): Promise<ExternalOrdersData> {
  const [activeOrders, archiveOrders, suppliers] = await Promise.all([
    // Toate comenzile în lucru vin fără limită, ca să nu fie împinse afară de arhivă.
    prisma.externalOrder.findMany({
      where: { status: { notIn: [...FINAL_STATUSES] } },
      include: { supplier: { select: { name: true } } },
      orderBy: { number: "desc" },
    }),
    prisma.externalOrder.findMany({
      where: { status: { in: [...FINAL_STATUSES] } },
      include: { supplier: { select: { name: true } } },
      orderBy: { number: "desc" },
      take: 250,
    }),
    prisma.partner.findMany({
      where: { kind: { in: ["SUPPLIER", "BOTH"] } },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return {
    active: activeOrders.map(mapRow),
    archive: archiveOrders.map(mapRow),
    suppliers,
  };
}
