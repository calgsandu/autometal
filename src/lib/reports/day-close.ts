import { prisma } from "@/lib/prisma";
import { COMPANY, vatFromGross } from "@/lib/company";
import { compareCalendarDays, formatDateInputValue } from "@/lib/operations/date-input";
import type { SalePaymentMethodStatus } from "@/lib/operations/sale-payment-method";

type MethodRow = {
  method: string | null;
  cnt: number;
  total_lei: number;
};

type CashRow = {
  cash_registered: boolean | null;
  cnt: number;
  total_lei: number;
};

export type DayCloseSale = {
  id: string;
  number: number;
  time: string;
  partnerName: string | null;
  totalLei: number;
  paymentMethod: SalePaymentMethodStatus;
  cashRegistered: boolean | null;
};

export type DayCloseReturn = {
  id: string;
  number: number;
  time: string;
  partnerName: string | null;
  sourceSaleNumber: number | null;
  totalLei: number;
  paymentMethod: SalePaymentMethodStatus;
};

const timeFormat = new Intl.DateTimeFormat("ro-MD", {
  timeZone: "Europe/Chisinau",
  hour: "2-digit",
  minute: "2-digit",
});

/**
 * Ora la care s-a făcut documentul. `documentDate` ține doar ziua (formularul o
 * salvează la amiază), deci toate vânzările arătau aceeași oră; cea adevărată e a
 * înregistrării. Un document trecut mai târziu, pe altă zi, nu are o oră cunoscută.
 */
export function documentTime(documentDate: Date, createdAt: Date) {
  return compareCalendarDays(documentDate, createdAt) === 0 ? timeFormat.format(createdAt) : "";
}

function dayBounds(dayParam?: string) {
  const effectiveDay = /^\d{4}-\d{2}-\d{2}$/.test(dayParam ?? "")
    ? dayParam!
    : formatDateInputValue(new Date());
  const parsed = new Date(`${effectiveDay}T00:00:00`);
  const start = !Number.isNaN(parsed.getTime()) ? parsed : new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { start, end };
}

function dayKeyOf(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/**
 * Închiderea de zi: cât s-a vândut, prin ce metodă de plată, cât a intrat efectiv
 * în casă și cât din vânzări a fost bătut la casa de marcat.
 *
 * Totalul unui document e `totalLei`, cu `totalEuro` ca rezervă pentru
 * documentele vechi — aceeași regulă ca în restul rapoartelor.
 */
export async function getDayCloseData(dayParam?: string) {
  const { start, end } = dayBounds(dayParam);

  const [byMethod, byCashRegister, returns, partnerPayments, sales, returnDocs] = await Promise.all([
    prisma.$queryRaw<MethodRow[]>`
      SELECT "paymentMethod"::text AS method,
             COUNT(*)::int AS cnt,
             COALESCE(SUM(COALESCE("totalLei", "totalEuro")), 0)::float8 AS total_lei
      FROM "StockDocument"
      WHERE type = 'SALE' AND "documentDate" >= ${start} AND "documentDate" < ${end}
      GROUP BY "paymentMethod"`,

    prisma.$queryRaw<CashRow[]>`
      SELECT "cashRegistered" AS cash_registered,
             COUNT(*)::int AS cnt,
             COALESCE(SUM(COALESCE("totalLei", "totalEuro")), 0)::float8 AS total_lei
      FROM "StockDocument"
      WHERE type = 'SALE' AND "documentDate" >= ${start} AND "documentDate" < ${end}
      GROUP BY "cashRegistered"`,

    prisma.$queryRaw<{ cnt: number; total_lei: number; cash_total_lei: number }[]>`
      SELECT COUNT(*)::int AS cnt,
             COALESCE(SUM(COALESCE(r."totalLei", r."totalEuro")), 0)::float8 AS total_lei,
             COALESCE(SUM(CASE
               WHEN COALESCE(r."paymentMethod"::text, s."paymentMethod"::text, 'CASH') = 'CASH'
               THEN COALESCE(r."totalLei", r."totalEuro", 0)
               ELSE 0
             END), 0)::float8 AS cash_total_lei
      FROM "StockDocument" r
      LEFT JOIN "StockDocument" s ON s.id = r."sourceDocumentId"
      WHERE r.type = 'RETURN' AND r."documentDate" >= ${start} AND r."documentDate" < ${end}`,

    prisma.partnerPayment.findMany({
      where: { paidAt: { gte: start, lt: end } },
      select: {
        id: true,
        amount: true,
        notes: true,
        idempotencyKey: true,
        partner: { select: { name: true } },
      },
      orderBy: { paidAt: "asc" },
    }),

    prisma.stockDocument.findMany({
      where: { type: "SALE", documentDate: { gte: start, lt: end } },
      select: {
        id: true,
        number: true,
        documentDate: true,
        createdAt: true,
        totalLei: true,
        totalEuro: true,
        paymentMethod: true,
        cashRegistered: true,
        partner: { select: { name: true } },
      },
      orderBy: [{ documentDate: "asc" }, { number: "asc" }],
    }),

    prisma.$queryRaw<
      {
        id: string;
        number: number;
        document_date: Date;
        created_at: Date;
        total_lei: number;
        payment_method: SalePaymentMethodStatus;
        partner_name: string | null;
        source_sale_number: number | null;
      }[]
    >`
      SELECT r.id,
             r.number,
             r."documentDate" AS document_date,
             r."createdAt" AS created_at,
             COALESCE(r."totalLei", r."totalEuro", 0)::float8 AS total_lei,
             COALESCE(r."paymentMethod", s."paymentMethod", 'CASH'::"SalePaymentMethod") AS payment_method,
             COALESCE(rp.name, sp.name) AS partner_name,
             s.number AS source_sale_number
      FROM "StockDocument" r
      LEFT JOIN "StockDocument" s ON s.id = r."sourceDocumentId"
      LEFT JOIN "Partner" rp ON rp.id = r."partnerId"
      LEFT JOIN "Partner" sp ON sp.id = s."partnerId"
      WHERE r.type = 'RETURN' AND r."documentDate" >= ${start} AND r."documentDate" < ${end}
      ORDER BY r."documentDate" ASC, r.number ASC`,
  ]);

  const method = (name: string) => byMethod.find((row) => row.method === name);
  const cash = method("CASH");
  const card = method("CARD");
  const credit = method("CREDIT");
  // Fără găleata asta, transferurile intrau în `salesTotal` dar dispăreau din
  // defalcare — suma coloanelor nu mai dădea totalul.
  const transfer = method("TRANSFER");
  const unspecified = byMethod.find((row) => row.method === null);

  const salesTotal = byMethod.reduce((sum, row) => sum + row.total_lei, 0);
  const salesCount = byMethod.reduce((sum, row) => sum + row.cnt, 0);
  const registered = byCashRegister.find((row) => row.cash_registered === true);
  const notRegistered = byCashRegister.find((row) => row.cash_registered === false);
  const undeclared = byCashRegister.find((row) => row.cash_registered === null);

  // Încasările aferente proformelor („payment-account...") intră în bancă, nu în sertarul cu numerar.
  const cashPartnerPayments = partnerPayments.filter(
    (payment) => !payment.idempotencyKey?.startsWith("payment-account"),
  );
  const bankPartnerPayments = partnerPayments.filter((payment) =>
    Boolean(payment.idempotencyKey?.startsWith("payment-account")),
  );
  const collectedFromPartners = cashPartnerPayments.reduce(
    (sum, payment) => sum + Number(payment.amount),
    0,
  );
  const collectedByBank = bankPartnerPayments.reduce(
    (sum, payment) => sum + Number(payment.amount),
    0,
  );
  const allReturnsTotal = returns[0]?.total_lei ?? 0;
  const returnsTotal = returns[0]?.cash_total_lei ?? 0;

  // Bani intrați efectiv azi în sertar: numerarul din vânzări + încasările numerar pe datorii
  // vechi − restituirile în numerar. Vânzările pe credit și pe transfer nu intră aici.
  const cashInHand = (cash?.total_lei ?? 0) + collectedFromPartners - returnsTotal;

  return {
    dayKey: dayKeyOf(start),
    salesCount,
    salesTotal,
    methods: {
      cash: { count: cash?.cnt ?? 0, lei: cash?.total_lei ?? 0 },
      card: { count: card?.cnt ?? 0, lei: card?.total_lei ?? 0 },
      credit: { count: credit?.cnt ?? 0, lei: credit?.total_lei ?? 0 },
      transfer: { count: transfer?.cnt ?? 0, lei: transfer?.total_lei ?? 0 },
      unspecified: { count: unspecified?.cnt ?? 0, lei: unspecified?.total_lei ?? 0 },
    },
    cashRegister: {
      registered: { count: registered?.cnt ?? 0, lei: registered?.total_lei ?? 0 },
      notRegistered: { count: notRegistered?.cnt ?? 0, lei: notRegistered?.total_lei ?? 0 },
      undeclared: { count: undeclared?.cnt ?? 0, lei: undeclared?.total_lei ?? 0 },
    },
    returnsCount: returns[0]?.cnt ?? 0,
    returnsLei: allReturnsTotal,
    cashReturnsLei: returnsTotal,
    collectedFromPartners,
    collectedByBank,
    cashInHand,
    netLei: salesTotal - allReturnsTotal,
    vat: COMPANY.vatPayer ? vatFromGross(salesTotal - allReturnsTotal) : null,
    partnerPayments: cashPartnerPayments.map((payment) => ({
      id: payment.id,
      partnerName: payment.partner.name,
      amountLei: Number(payment.amount),
      notes: payment.notes,
    })),
    bankPayments: bankPartnerPayments.map((payment) => ({
      id: payment.id,
      partnerName: payment.partner.name,
      amountLei: Number(payment.amount),
      notes: payment.notes,
    })),
    sales: sales.map((sale): DayCloseSale => ({
      id: sale.id,
      number: sale.number,
      time: documentTime(sale.documentDate, sale.createdAt),
      partnerName: sale.partner?.name ?? null,
      totalLei: Number(sale.totalLei ?? sale.totalEuro ?? 0),
      paymentMethod: sale.paymentMethod,
      cashRegistered: sale.cashRegistered,
    })),
    returnDocs: returnDocs.map((ret): DayCloseReturn => ({
      id: ret.id,
      number: ret.number,
      time: documentTime(ret.document_date, ret.created_at),
      partnerName: ret.partner_name,
      sourceSaleNumber: ret.source_sale_number,
      totalLei: ret.total_lei,
      paymentMethod: ret.payment_method,
    })),
  };
}

export type DayCloseData = Awaited<ReturnType<typeof getDayCloseData>>;
