import { NextRequest } from "next/server";
import { getCurrentAppUser } from "@/lib/auth/access";
import { canWriteCatalog } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import {
  PRODUCT_SEARCH_MAX_QUERY,
  toProductSearchResult,
  type ProductSearchResult,
} from "@/lib/catalog/product-search";
import { findMatchingProductIds } from "@/lib/catalog/product-match";
import { productLabelInclude } from "@/lib/catalog/product-include";
import { STATUS_LABELS } from "@/lib/external-orders/status";

export const dynamic = "force-dynamic";

export type CrmGlobalSearchPartner = {
  id: string;
  name: string;
  kind: "CUSTOMER" | "SUPPLIER" | "BOTH";
  phone: string | null;
  idno: string | null;
  discountPercent: number | null;
};

export type CrmGlobalSearchProforma = {
  id: string;
  number: number;
  customerName: string;
  totalGrossLei: number;
  statusLabel: string;
  tone: "green" | "amber" | "blue" | "gray";
};

export type CrmGlobalSearchOrder = {
  id: string;
  number: number;
  customerName: string;
  partCode: string | null;
  partDescription: string;
  statusLabel: string;
  quotedPriceLei: number | null;
};

export type CrmGlobalSearchDocument = {
  id: string;
  type: "SALE" | "RECEIPT" | "RETURN" | "ADJUSTMENT";
  number: number;
  partnerName: string | null;
  totalLei: number;
  dateIso: string;
};

export type CrmGlobalSearchResponse = {
  products: ProductSearchResult[];
  partners: CrmGlobalSearchPartner[];
  proformas: CrmGlobalSearchProforma[];
  orders: CrmGlobalSearchOrder[];
  documents: CrmGlobalSearchDocument[];
};

const EMPTY_RESPONSE: CrmGlobalSearchResponse = {
  products: [],
  partners: [],
  proformas: [],
  orders: [],
  documents: [],
};

export async function GET(request: NextRequest) {
  const user = await getCurrentAppUser();
  if (!user) {
    return new Response("Neautentificat", { status: 401 });
  }

  const raw = request.nextUrl.searchParams.get("q") ?? "";
  const query = raw.trim().replace(/\s+/g, " ").slice(0, PRODUCT_SEARCH_MAX_QUERY);
  const numeric = Number.parseInt(query.replace(/^#/, ""), 10);
  const hasNumber = Number.isInteger(numeric) && numeric > 0 && /^#?\d+$/.test(query);
  if (query.length < 2 && !hasNumber) {
    return Response.json(EMPTY_RESPONSE);
  }

  const canModify = canWriteCatalog(user.role);

  const [products, partners, proformas, orders, documents] = await Promise.all([
    query.length >= 2
      ? (async (): Promise<ProductSearchResult[]> => {
          const matchedIds = await findMatchingProductIds(query, 8);
          if (matchedIds.length === 0) return [];
          const rows = await prisma.product.findMany({
            where: {
              id: { in: matchedIds },
              ...(user.role === "ANGAJAT" ? { stock: { gt: 0 } } : {}),
            },
            include: productLabelInclude,
          });
          const byId = new Map(rows.map((row) => [row.id, row]));
          return matchedIds
            .map((id) => byId.get(id))
            .filter((row) => row !== undefined)
            .slice(0, 6)
            .map((row) => toProductSearchResult(row, canModify));
        })()
      : Promise.resolve([]),

    canModify
      ? prisma.partner.findMany({
          where: {
            OR: [
              { name: { contains: query, mode: "insensitive" } },
              { phone: { contains: query, mode: "insensitive" } },
              { email: { contains: query, mode: "insensitive" } },
              { idno: { contains: query, mode: "insensitive" } },
            ],
          },
          orderBy: { name: "asc" },
          take: 5,
          select: {
            id: true,
            name: true,
            kind: true,
            phone: true,
            idno: true,
            discountPercent: true,
          },
        })
      : Promise.resolve([]),

    prisma.paymentAccount.findMany({
      where: {
        OR: [
          ...(hasNumber ? [{ number: numeric }] : []),
          { customerName: { contains: query, mode: "insensitive" } },
          { customerIdno: { contains: query, mode: "insensitive" } },
        ],
      },
      orderBy: { number: "desc" },
      take: 4,
      select: {
        id: true,
        number: true,
        customerName: true,
        totalGross: true,
        status: true,
        paidAt: true,
        fulfilledAt: true,
      },
    }),

    prisma.externalOrder.findMany({
      where: {
        OR: [
          ...(hasNumber ? [{ number: numeric }] : []),
          { customerName: { contains: query, mode: "insensitive" } },
          { customerPhone: { contains: query, mode: "insensitive" } },
          { productCode: { contains: query, mode: "insensitive" } },
          { productName: { contains: query, mode: "insensitive" } },
        ],
      },
      orderBy: { number: "desc" },
      take: 4,
    }),

    prisma.stockDocument.findMany({
      where: {
        ...(canModify ? {} : { type: "SALE" as const }),
        OR: [
          ...(hasNumber ? [{ number: numeric }] : []),
          { externalNumber: { contains: query, mode: "insensitive" } },
          { partner: { name: { contains: query, mode: "insensitive" } } },
        ],
      },
      orderBy: [{ documentDate: "desc" }, { number: "desc" }],
      take: 4,
      select: {
        id: true,
        type: true,
        number: true,
        documentDate: true,
        totalLei: true,
        totalEuro: true,
        partner: { select: { name: true } },
      },
    }),
  ]);

  const response: CrmGlobalSearchResponse = {
    products,
    partners: partners.map((p) => ({
      id: p.id,
      name: p.name,
      kind: p.kind,
      phone: p.phone,
      idno: p.idno,
      discountPercent: p.discountPercent != null ? Number(p.discountPercent) : null,
    })),
    proformas: proformas.map((p) => {
      const statusLabel =
        p.status === "CANCELLED"
          ? "Anulat"
          : p.paidAt && p.fulfilledAt
            ? "Achitat și predat"
            : p.fulfilledAt
              ? "Predat, neachitat"
              : p.paidAt
                ? "Achitat — de predat"
                : "Neachitat";
      const tone =
        p.status === "CANCELLED"
          ? ("gray" as const)
          : p.paidAt && p.fulfilledAt
            ? ("green" as const)
            : p.paidAt
              ? ("blue" as const)
              : ("amber" as const);
      return {
        id: p.id,
        number: p.number,
        customerName: p.customerName,
        totalGrossLei: Number(p.totalGross),
        statusLabel,
        tone,
      };
    }),
    orders: orders.map((o) => ({
      id: o.id,
      number: o.number,
      customerName: o.customerName,
      partCode: o.productCode,
      partDescription: o.productName,
      statusLabel: STATUS_LABELS[o.status] ?? o.status,
      quotedPriceLei: o.salePriceLei != null ? Number(o.salePriceLei) : null,
    })),
    documents: documents.map((d) => ({
      id: d.id,
      type: d.type,
      number: d.number,
      partnerName: d.partner?.name ?? null,
      totalLei: Number(d.totalLei ?? d.totalEuro ?? 0),
      dateIso: d.documentDate.toISOString().slice(0, 10),
    })),
  };

  return Response.json(response);
}
