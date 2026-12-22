import { getCurrentAppUser } from "@/lib/auth/access";
import { canManageStaff } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { XLSX, xlsxResponse } from "@/lib/export/xlsx";
import { formatDateInputValue } from "@/lib/operations/date-input";

export const dynamic = "force-dynamic";

const num = (value: { toString(): string } | number | null | undefined) =>
  value == null ? "" : Number(value);

const isoDate = (value: Date | null | undefined) =>
  value ? formatDateInputValue(value) : "";

/** Backup complet al tuturor datelor de business într-un singur xlsx. Doar ADMIN. */
export async function GET() {
  const user = await getCurrentAppUser();
  if (!user) return new Response("Neautentificat", { status: 401 });
  if (!canManageStaff(user.role)) {
    return new Response("Acces interzis", { status: 403 });
  }

  const [
    products,
    productFitments,
    partners,
    partnerPayments,
    paymentAccounts,
    externalOrders,
    warehouses,
    stocks,
    documents,
    priceChanges,
    restockTasks,
  ] = await Promise.all([
    prisma.product.findMany({
      include: {
        type: true,
        fitment: { include: { carModel: { include: { brand: true } } } },
      },
      orderBy: { description: "asc" },
    }),
    prisma.productFitment.findMany({
      include: {
        product: { select: { externalCode: true, description: true } },
        fitment: { include: { carModel: { include: { brand: true } } } },
      },
    }),
    prisma.partner.findMany({ orderBy: { name: "asc" } }),
    prisma.partnerPayment.findMany({
      include: { partner: { select: { name: true } } },
      orderBy: { paidAt: "asc" },
    }),
    prisma.paymentAccount.findMany({
      include: {
        warehouse: { select: { name: true } },
        lines: true,
      },
      orderBy: { number: "asc" },
    }),
    prisma.externalOrder.findMany({
      include: {
        supplier: { select: { name: true } },
      },
      orderBy: { number: "asc" },
    }),
    prisma.warehouse.findMany({ orderBy: { name: "asc" } }),
    prisma.warehouseStock.findMany({
      where: { quantity: { not: 0 } },
      include: {
        warehouse: { select: { name: true } },
        product: { select: { externalCode: true, description: true } },
      },
      orderBy: [{ warehouse: { name: "asc" } }],
    }),
    prisma.stockDocument.findMany({
      include: {
        warehouse: { select: { name: true } },
        partner: { select: { name: true } },
        lines: {
          include: {
            product: { select: { externalCode: true, description: true } },
            externalSupplier: { select: { name: true } },
          },
        },
      },
      orderBy: [{ documentDate: "asc" }, { number: "asc" }],
    }),
    prisma.priceChange.findMany({
      include: { product: { select: { externalCode: true, description: true } } },
      orderBy: { createdAt: "desc" },
      take: 5000,
    }),
    prisma.restockTask.findMany({
      include: {
        warehouse: { select: { name: true } },
        product: { select: { externalCode: true, description: true } },
      },
      orderBy: { requestedAt: "asc" },
    }),
  ]);

  const wb = XLSX.utils.book_new();
  const sheet = (name: string, aoa: (string | number)[][]) =>
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), name);

  sheet("Produse", [
    [
      "Cod",
      "Cod alternativ",
      "Descriere",
      "Descriere RU",
      "Tip",
      "Brand",
      "Model",
      "Compatibilitate",
      "Stoc",
      "Stoc minim",
      "Preț EUR",
      "Cost lei",
      "Preț vânzare lei",
      "Piesă locală",
      "Notițe",
      "Notițe RU",
      "Sursă",
    ],
    ...products.map((p) => [
      p.externalCode ?? "",
      p.alternativeCode ?? "",
      p.description,
      p.descriptionRu ?? "",
      p.type.name,
      p.fitment.carModel.brand.name,
      p.fitment.carModel.name,
      p.fitment.label,
      p.stock ?? 0,
      p.minStock ?? "",
      num(p.priceEuro),
      num(p.costLei),
      num(p.salePriceLei),
      p.isLocal ? "DA" : "",
      p.notes ?? "",
      p.notesRu ?? "",
      p.source,
    ]),
  ]);

  sheet("Compatibilitati", [
    ["Cod produs", "Produs", "Brand", "Model", "Etichetă", "An început", "An sfârșit", "Deschis (+)"],
    ...productFitments.map((pf) => [
      pf.product.externalCode ?? "",
      pf.product.description,
      pf.fitment.carModel.brand.name,
      pf.fitment.carModel.name,
      pf.fitment.label,
      pf.fitment.yearStart ?? "",
      pf.fitment.yearEnd ?? "",
      pf.fitment.yearOpenEnded ? "DA" : "",
    ]),
  ]);

  sheet("Parteneri", [
    [
      "Nume",
      "Tip",
      "Telefon",
      "Email",
      "IDNO",
      "Cod TVA",
      "Adresă",
      "IBAN",
      "Bancă",
      "Cod bancă",
      "Discount %",
      "Note",
    ],
    ...partners.map((p) => [
      p.name,
      p.kind,
      p.phone ?? "",
      p.email ?? "",
      p.idno ?? "",
      p.vatCode ?? "",
      p.address ?? "",
      p.iban ?? "",
      p.bankName ?? "",
      p.bankCode ?? "",
      num(p.discountPercent),
      p.notes ?? "",
    ]),
  ]);

  sheet("Incasari parteneri", [
    ["Data", "Partener", "Suma lei", "Notițe", "Referință"],
    ...partnerPayments.map((pay) => [
      isoDate(pay.paidAt),
      pay.partner.name,
      num(pay.amount),
      pay.notes ?? "",
      pay.idempotencyKey ?? "",
    ]),
  ]);

  sheet("Conturi plata", [
    [
      "Număr",
      "Status",
      "Data emiterii",
      "Scadența",
      "Achitat la",
      "Predat la",
      "Client",
      "IDNO client",
      "IBAN client",
      "Depozit",
      "Fără TVA lei",
      "TVA lei",
      "Total lei",
      "e-Factura status",
      "e-Factura requestId",
      "Notițe",
    ],
    ...paymentAccounts.map((a) => [
      a.number,
      a.status,
      isoDate(a.issueDate),
      isoDate(a.dueDate),
      isoDate(a.paidAt),
      isoDate(a.fulfilledAt),
      a.customerName,
      a.customerIdno ?? "",
      a.customerIban ?? "",
      a.warehouse.name,
      num(a.totalNet),
      num(a.totalVat),
      num(a.totalGross),
      a.eFacturaStatus,
      a.eFacturaRequestId ?? "",
      a.notes ?? "",
    ]),
  ]);

  sheet("Linii conturi", [
    ["Cont #", "Cod", "Descriere", "Cantitate", "Preț unitar lei", "Fără TVA lei", "TVA lei", "Total lei"],
    ...paymentAccounts.flatMap((a) =>
      a.lines.map((line) => [
        a.number,
        line.productCode ?? "",
        line.description,
        line.quantity,
        num(line.unitPriceGross),
        num(line.totalNet),
        num(line.totalVat),
        num(line.totalGross),
      ]),
    ),
  ]);

  sheet("Comenzi externe", [
    [
      "Număr",
      "Status",
      "Client",
      "Telefon client",
      "Furnizor",
      "Cod piesă",
      "Descriere piesă",
      "Cantitate",
      "Cost furnizor lei",
      "Preț ofertat lei",
      "Creată la",
      "Oferta expiră",
      "Notițe",
    ],
    ...externalOrders.map((o) => [
      o.number,
      o.status,
      o.customerName,
      o.customerPhone ?? "",
      o.supplier?.name ?? "",
      o.productCode ?? "",
      o.productName,
      o.quantity,
      num(o.supplierPriceLei),
      num(o.salePriceLei),
      isoDate(o.createdAt),
      isoDate(o.offerValidUntil),
      o.notes ?? "",
    ]),
  ]);

  sheet("Depozite", [
    ["Nume", "Implicit", "Activ"],
    ...warehouses.map((w) => [w.name, w.isDefault ? "DA" : "", w.active ? "DA" : "NU"]),
  ]);

  sheet("Stocuri", [
    ["Depozit", "Cod", "Produs", "Cantitate"],
    ...stocks.map((s) => [
      s.warehouse.name,
      s.product.externalCode ?? "",
      s.product.description,
      s.quantity,
    ]),
  ]);

  const docNumberById = new Map(documents.map((d) => [d.id, d.number]));

  sheet("Documente", [
    [
      "Tip",
      "Număr",
      "Data",
      "Depozit",
      "Partener",
      "Plată",
      "Bon fiscal",
      "Factură externă",
      "Discount %",
      "Vânzare sursă",
      "Note",
      "Total lei",
    ],
    ...documents.map((d) => [
      d.type,
      d.number,
      isoDate(d.documentDate),
      d.warehouse.name,
      d.partner?.name ?? "",
      d.paymentMethod ?? "",
      d.cashRegistered === true ? "DA" : d.cashRegistered === false ? "NU" : "",
      d.externalNumber ?? "",
      num(d.discountPercent),
      d.sourceDocumentId && docNumberById.has(d.sourceDocumentId)
        ? `#${docNumberById.get(d.sourceDocumentId)}`
        : "",
      d.notes ?? "",
      num(d.totalLei ?? d.totalEuro),
    ]),
  ]);

  sheet("Linii documente", [
    ["Document", "Cod", "Produs", "Furnizor extern", "Cantitate", "Preț vânzare lei", "Cost lei"],
    ...documents.flatMap((d) =>
      d.lines.map((line) => [
        `${d.type} #${d.number}`,
        line.product?.externalCode ?? line.externalCode ?? "",
        line.product?.description ?? `${line.externalName ?? "Piesă externă"} (extern)`,
        line.externalSupplier?.name ?? "",
        line.quantity,
        num(line.unitPriceEuro),
        num(line.unitCostLei),
      ]),
    ),
  ]);

  sheet("Istoric preturi", [
    ["Data", "Cod", "Produs", "Cost vechi", "Cost nou", "Preț vechi", "Preț nou", "EUR vechi", "EUR nou", "Utilizator"],
    ...priceChanges.map((pc) => [
      isoDate(pc.createdAt),
      pc.product.externalCode ?? "",
      pc.product.description,
      num(pc.costLeiBefore),
      num(pc.costLeiAfter),
      num(pc.salePriceLeiBefore),
      num(pc.salePriceLeiAfter),
      num(pc.priceEuroBefore),
      num(pc.priceEuroAfter),
      pc.changedByName ?? "",
    ]),
  ]);

  sheet("De adus 110A", [
    ["Data cererii", "Depozit", "Cod", "Produs", "Cantitate"],
    ...restockTasks.map((rt) => [
      isoDate(rt.requestedAt),
      rt.warehouse.name,
      rt.product.externalCode ?? "",
      rt.product.description,
      rt.quantity,
    ]),
  ]);

  const stamp = formatDateInputValue(new Date());
  return xlsxResponse(wb, `backup-autometal-${stamp}.xlsx`);
}
