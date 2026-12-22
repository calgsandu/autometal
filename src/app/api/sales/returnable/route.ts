import { NextRequest } from "next/server";
import { getCurrentAppUser } from "@/lib/auth/access";
import { canWriteCatalog } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/app/crm/_components/format";
import { lineDescription } from "@/lib/operations/line-display";
import type { SalePaymentMethodStatus } from "@/lib/operations/sale-payment-method";

function returnKey(line: {
  productId: string | null;
  externalCode: string | null;
  externalName: string | null;
}) {
  return line.productId
    ? `prod:${line.productId}`
    : `ext:${line.externalCode ?? ""}:${line.externalName ?? ""}`;
}

export async function GET(request: NextRequest) {
  const user = await getCurrentAppUser();
  if (!user) return new Response("Neautentificat", { status: 401 });
  if (!canWriteCatalog(user.role)) {
    return new Response("Acces interzis", { status: 403 });
  }

  const params = request.nextUrl.searchParams;
  const id = params.get("id")?.trim();
  const q = params.get("q")?.trim() ?? "";
  const numericMatch = q.replace(/^#/, "").trim();
  const saleNumber = /^\d+$/.test(numericMatch) ? Number(numericMatch) : null;

  const sales = await prisma.stockDocument.findMany({
    where: id
      ? { id, type: "SALE" }
      : q
        ? {
            type: "SALE",
            OR: [
              ...(saleNumber !== null ? [{ number: saleNumber }] : []),
              { partner: { name: { contains: q, mode: "insensitive" } } },
              { partner: { phone: { contains: q, mode: "insensitive" } } },
              { externalNumber: { contains: q, mode: "insensitive" } },
              {
                lines: {
                  some: {
                    OR: [
                      { externalCode: { contains: q, mode: "insensitive" } },
                      { externalName: { contains: q, mode: "insensitive" } },
                      { product: { externalCode: { contains: q, mode: "insensitive" } } },
                      { product: { description: { contains: q, mode: "insensitive" } } },
                    ],
                  },
                },
              },
            ],
          }
        : { type: "SALE" },
    include: {
      warehouse: { select: { name: true } },
      partner: { select: { name: true } },
      lines: {
        include: {
          product: { select: { externalCode: true, description: true } },
        },
        orderBy: { createdAt: "asc" },
      },
    },
    orderBy: [{ documentDate: "desc" }, { number: "desc" }],
    take: id ? 1 : 40,
  });

  if (sales.length === 0) {
    return Response.json({ sales: [] });
  }

  const priorReturns = await prisma.stockDocumentLine.findMany({
    where: {
      document: {
        type: "RETURN",
        sourceDocumentId: { in: sales.map((sale) => sale.id) },
      },
    },
    select: {
      productId: true,
      externalCode: true,
      externalName: true,
      quantity: true,
      document: { select: { sourceDocumentId: true } },
    },
  });

  const returnedBySaleAndKey = new Map<string, number>();
  for (const rLine of priorReturns) {
    const srcId = rLine.document.sourceDocumentId;
    if (!srcId) continue;
    const mapKey = `${srcId}::${returnKey(rLine)}`;
    returnedBySaleAndKey.set(mapKey, (returnedBySaleAndKey.get(mapKey) ?? 0) + rLine.quantity);
  }

  const formatted = sales.flatMap((sale) => {
    const lines = sale.lines
      .map((line) => {
        const returned = returnedBySaleAndKey.get(`${sale.id}::${returnKey(line)}`) ?? 0;
        const remaining = Math.max(0, line.quantity - returned);
        const code = line.product?.externalCode ?? line.externalCode;
        return {
          sourceLineId: line.id,
          productId: line.productId ?? "",
          isExternal: !line.productId,
          label: `${code ? `${code} · ` : ""}${lineDescription(line)}`,
          soldQuantity: line.quantity,
          quantity: remaining,
          unitPriceLei: Number(line.unitPriceEuro ?? 0),
        };
      })
      .filter((line) => line.quantity > 0);

    if (lines.length === 0 && !id) return [];

    return [
      {
        id: sale.id,
        number: sale.number,
        dateLabel: formatDate(sale.documentDate),
        warehouseName: sale.warehouse.name,
        partnerName: sale.partner?.name ?? null,
        paymentMethod: (sale.paymentMethod ?? null) as SalePaymentMethodStatus,
        lines,
      },
    ];
  });

  return Response.json({ sales: formatted });
}
