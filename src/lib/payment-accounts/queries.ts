import { prisma } from "@/lib/prisma";

const accountInclude = {
  warehouse: { select: { id: true, name: true } },
  partner: { select: { id: true, name: true } },
  saleDocument: { select: { id: true, number: true } },
  lines: {
    orderBy: { createdAt: "asc" as const },
    include: {
      product: {
        select: {
          fitment: { include: { carModel: { include: { brand: true } } } },
          productFitments: {
            select: { fitment: { include: { carModel: { include: { brand: true } } } } },
          },
        },
      },
    },
  },
} as const;

export async function getPaymentAccountsData() {
  const [openUnpaid, recentOther, customers, warehouses] = await Promise.all([
    // Toate proformele active neachitate (sau achitate și încă nepredate) vin integral,
    // ca restanțele mai vechi să nu dispară în spatele limitei de arhivă.
    prisma.paymentAccount.findMany({
      where: {
        cancelledAt: null,
        OR: [{ paidAt: null }, { fulfilledAt: null }],
      },
      include: accountInclude,
      orderBy: [{ issueDate: "desc" }, { number: "desc" }],
    }),
    prisma.paymentAccount.findMany({
      where: {
        OR: [
          { cancelledAt: { not: null } },
          { AND: [{ paidAt: { not: null } }, { fulfilledAt: { not: null } }] },
        ],
      },
      include: accountInclude,
      orderBy: [{ issueDate: "desc" }, { number: "desc" }],
      take: 120,
    }),
    prisma.partner.findMany({
      where: { kind: { in: ["CUSTOMER", "BOTH"] } },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        idno: true,
        address: true,
        discountPercent: true,
      },
    }),
    prisma.warehouse.findMany({
      where: { active: true },
      orderBy: [{ isDefault: "desc" }, { name: "asc" }],
      select: { id: true, name: true },
    }),
  ]);

  const accounts = [...openUnpaid, ...recentOther].sort(
    (a, b) => b.issueDate.getTime() - a.issueDate.getTime() || b.number - a.number,
  );

  return {
    // Decimal-ul Prisma nu trece pragul server→client; sumele pleacă numere.
    accounts: accounts.map((account) => ({
      ...account,
      ...asNumbers(account, ["totalNet", "totalVat", "totalGross"]),
      lines: account.lines.map((line) => ({
        ...line,
        ...asNumbers(line, ["unitPriceGross", "unitPriceNet", "totalNet", "totalVat", "totalGross"]),
      })),
    })),
    customers: customers.map((customer) => ({
      ...customer,
      discountPercent:
        customer.discountPercent === null ? null : Number(customer.discountPercent),
    })),
    warehouses,
  };
}

function asNumbers<K extends string>(row: Record<K, unknown>, keys: K[]) {
  return Object.fromEntries(keys.map((key) => [key, Number(row[key])])) as Record<K, number>;
}

export type PaymentAccountsData = Awaited<ReturnType<typeof getPaymentAccountsData>>;
