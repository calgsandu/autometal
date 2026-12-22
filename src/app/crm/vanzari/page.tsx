import Link from "next/link";
import { CalendarRange, Clock, ShoppingCart, XCircle } from "lucide-react";
import { Suspense } from "react";
import {
  getOperationsData,
  getSalesDayData,
  type OperationsData,
  type SalesDayData,
} from "@/lib/operations/queries";
import { formatDateInputValue } from "@/lib/operations/date-input";
import { prisma } from "@/lib/prisma";
import { StockSaleDialog } from "@/app/operations/stock-document-dialog";
import { canCreateSales, canWriteCatalog } from "@/lib/roles";
import { CrmHeader } from "../_components/section-header";
import { requireCrmSection } from "../_components/guard";
import { HeroPanel, SegmentCount, StatusBadge, segmentCls, segmentedCls, WorkspaceSkeleton } from "../_components/ui";
import {
  RecentDocumentsTable,
  SalesRegisterExport,
  documentTotalLei,
} from "../_components/documents-table";
import { toCustomerOptions, toSupplierOptions, toWarehouseOptions } from "../_components/operations-options";
import { dateTimeFormat, formatMoney, formatNumber } from "../_components/format";
import { SalesDayNav } from "../sales-day-nav";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type EmployeeRequestItem = {
  id: string;
  status: "PENDING" | "REJECTED";
  summary: string;
  reviewNote: string | null;
  reviewedByName: string | null;
  createdAt: Date;
};

async function getMyRecentSaleRequests(userId: string): Promise<EmployeeRequestItem[]> {
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const rows = await prisma.pendingOperation.findMany({
    where: {
      requestedById: userId,
      kind: "SALE",
      OR: [
        { status: "PENDING" },
        { status: "REJECTED", updatedAt: { gte: since } },
      ],
    },
    orderBy: { createdAt: "desc" },
    take: 10,
    select: {
      id: true,
      status: true,
      summary: true,
      reviewNote: true,
      reviewedByName: true,
      createdAt: true,
    },
  });
  return rows.filter(
    (row): row is EmployeeRequestItem =>
      row.status === "PENDING" || row.status === "REJECTED",
  );
}

export default async function SalesPage({
  searchParams,
}: {
  searchParams: Promise<{ day?: string; filtru?: string }>;
}) {
  const appUser = await requireCrmSection("vanzari");
  const { day, filtru } = await searchParams;
  const filter = saleFilters.some((item) => item.id === filtru) ? (filtru as SaleFilterId) : "toate";
  const canModify = canWriteCatalog(appUser.role);
  const canSell = canCreateSales(appUser.role);
  const operationsPromise = getOperationsData("vanzari");
  const salesDayPromise = getSalesDayData(day);
  const myRequestsPromise = appUser.role === "ANGAJAT" ? getMyRecentSaleRequests(appUser.id) : Promise.resolve([]);

  return (
    <>
      <CrmHeader section="vanzari" role={appUser.role}>
        <Suspense fallback={null}>
          <SalesActions
            operationsPromise={operationsPromise}
            salesDayPromise={salesDayPromise}
            canModify={canModify}
            canSell={canSell}
          />
        </Suspense>
      </CrmHeader>
      <Suspense key={`${day ?? "azi"}:${filter}`} fallback={<WorkspaceSkeleton cards={3} rows={5} />}>
        <Loader
          filter={filter}
          salesDayPromise={salesDayPromise}
          operationsPromise={operationsPromise}
          myRequestsPromise={myRequestsPromise}
          canModify={canModify}
        />
      </Suspense>
    </>
  );
}

async function SalesActions({
  operationsPromise,
  salesDayPromise,
  canModify,
  canSell,
}: {
  operationsPromise: Promise<OperationsData>;
  salesDayPromise: Promise<SalesDayData>;
  canModify: boolean;
  canSell: boolean;
}) {
  const [operations, { dayKey }] = await Promise.all([operationsPromise, salesDayPromise]);
  return (
    <>
      <SalesDayNav dayKey={dayKey} />
      {canModify ? <SalesRegisterExport /> : null}
      {canSell ? (
        <StockSaleDialog
          openFromUrl
          warehouses={toWarehouseOptions(operations.warehouses)}
          customers={toCustomerOptions(operations.customers)}
          suppliers={toSupplierOptions(operations.suppliers)}
        />
      ) : null}
    </>
  );
}

async function Loader({
  filter,
  salesDayPromise,
  operationsPromise,
  myRequestsPromise,
  canModify,
}: {
  filter: SaleFilterId;
  salesDayPromise: Promise<SalesDayData>;
  operationsPromise: Promise<OperationsData>;
  myRequestsPromise: Promise<EmployeeRequestItem[]>;
  canModify: boolean;
}) {
  const [salesDay, operations, myRequests] = await Promise.all([
    salesDayPromise,
    operationsPromise,
    myRequestsPromise,
  ]);
  return (
    <SalesWorkspace
      filter={filter}
      canModify={canModify}
      salesDay={salesDay}
      operations={operations}
      myRequests={myRequests}
    />
  );
}

const salesDayLabelFormat = new Intl.DateTimeFormat("ro-MD", {
  timeZone: "Europe/Chisinau",
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});
const salesMonthLabelFormat = new Intl.DateTimeFormat("ro-MD", {
  timeZone: "Europe/Chisinau",
  month: "long",
  year: "numeric",
});

const saleFilters = [
  { id: "toate", label: "Toate", match: () => true },
  { id: "numerar", label: "Numerar", match: (sale: { paymentMethod: string | null }) => sale.paymentMethod === "CASH" },
  { id: "card", label: "Card", match: (sale: { paymentMethod: string | null }) => sale.paymentMethod === "CARD" },
  { id: "transfer", label: "Transfer", match: (sale: { paymentMethod: string | null }) => sale.paymentMethod === "TRANSFER" },
  { id: "datorie", label: "Pe datorie", match: (sale: { paymentMethod: string | null }) => sale.paymentMethod === "CREDIT" },
  { id: "nespecificat", label: "Nespecificat", match: (sale: { paymentMethod: string | null }) => sale.paymentMethod === null },
] as const;
type SaleFilterId = (typeof saleFilters)[number]["id"];

const paymentSegments = [
  { method: "CASH", label: "Numerar", tone: "green" },
  { method: "CARD", label: "Card", tone: "blue" },
  { method: "TRANSFER", label: "Transfer", tone: "lilac" },
  { method: "CREDIT", label: "Pe datorie", tone: "yellow" },
  { method: null, label: "Nespecificat", tone: "red" },
] as const;

function SalesWorkspace({
  filter,
  canModify,
  salesDay,
  operations,
  myRequests,
}: {
  filter: SaleFilterId;
  canModify: boolean;
  salesDay: SalesDayData;
  operations: OperationsData;
  myRequests: EmployeeRequestItem[];
}) {
  const { dayKey, sales, monthCount, monthLei } = salesDay;
  const dayProducts = sales.reduce(
    (total, document) =>
      total + document.lines.reduce((lineTotal, line) => lineTotal + line.quantity, 0),
    0,
  );
  const dayLei = sales.reduce((total, document) => total + documentTotalLei(document), 0);
  const selectedDate = new Date(`${dayKey}T12:00:00`);
  const isToday = dayKey === formatDateInputValue(new Date());
  const monthName = salesMonthLabelFormat.format(selectedDate);
  const activeFilter = saleFilters.find((item) => item.id === filter) ?? saleFilters[0];
  const visibleFilters = saleFilters.filter(
    (item) =>
      item.id === "toate" ||
      item.id === "datorie" ||
      item.id === filter ||
      sales.some((sale) => item.match(sale)),
  );

  return (
    <section className="motion-page grid grid-cols-1 gap-3 p-4 lg:px-6 lg:py-2">
      {myRequests.length > 0 ? (
        <div className="crm-card grid gap-2 p-3.5">
          <p className="text-xs font-semibold text-(--c-muted-2)">
            Cererile mele de vânzare ({myRequests.length})
          </p>
          <div className="grid gap-1.5">
            {myRequests.map((req) => (
              <div
                key={req.id}
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm ${
                  req.status === "REJECTED"
                    ? "border-(--c-red-line) bg-(--c-red-soft)"
                    : "border-(--c-amber-line) bg-(--c-amber-soft)"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-(--c-ink)">{req.summary}</p>
                  {req.status === "REJECTED" && req.reviewNote ? (
                    <p className="mt-0.5 text-xs font-medium text-(--c-red)">
                      Motiv respingere{req.reviewedByName ? ` (${req.reviewedByName})` : ""}: „{req.reviewNote}”
                    </p>
                  ) : (
                    <p className="mt-0.5 text-xs text-(--c-muted)">
                      Trimisă la {dateTimeFormat.format(req.createdAt)} — așteaptă confirmarea directorului
                    </p>
                  )}
                </div>
                <StatusBadge tone={req.status === "REJECTED" ? "red" : "amber"}>
                  {req.status === "REJECTED" ? (
                    <>
                      <XCircle aria-hidden="true" /> Respinsă
                    </>
                  ) : (
                    <>
                      <Clock aria-hidden="true" /> În așteptare
                    </>
                  )}
                </StatusBadge>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <HeroPanel
        label={isToday ? "Vânzări azi" : `Vânzări, ${salesDayLabelFormat.format(selectedDate)}`}
        value={`${formatMoney(dayLei)} lei`}
        note={`${formatNumber(sales.length)} vânzări, ${formatNumber(dayProducts)} produse`}
        segments={paymentSegments
          .map(({ method, label, tone }) => {
            const lei = sales
              .filter((sale) => (sale.paymentMethod ?? null) === method)
              .reduce((total, sale) => total + documentTotalLei(sale), 0);
            return { label, value: `${formatMoney(lei)} lei`, amount: lei, tone };
          })
          .filter((segment) => segment.amount > 0)}
        stats={[
          {
            label: `Total ${monthName}`,
            value: `${formatMoney(monthLei)} lei`,
            hint: `${formatNumber(monthCount)} vânzări în lună`,
            icon: CalendarRange,
            tone: "lilac",
          },
          {
            label: "Vânzare medie azi",
            value: sales.length > 0 ? `${formatMoney(dayLei / sales.length)} lei` : "—",
            icon: ShoppingCart,
            tone: "blue",
          },
        ]}
      />

      <div className="grid gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="mr-2 text-sm font-semibold text-(--c-ink) first-letter:uppercase">
            {salesDayLabelFormat.format(selectedDate)}
          </h2>
          <div className={segmentedCls}>
            {visibleFilters.map((item) => {
              const count = sales.filter((sale) => item.match(sale)).length;
              const active = item.id === filter;
              const query = new URLSearchParams();
              if (dayKey && !isToday) query.set("day", dayKey);
              if (item.id !== "toate") query.set("filtru", item.id);
              const search = query.toString();
              return (
                <Link
                  key={item.id}
                  aria-current={active ? "true" : undefined}
                  href={search ? `/crm/vanzari?${search}` : "/crm/vanzari"}
                  className={segmentCls(active)}
                >
                  {item.label} <SegmentCount active={active} value={count} />
                </Link>
              );
            })}
          </div>
        </div>
        <RecentDocumentsTable
          documents={sales.filter((sale) => activeFilter.match(sale))}
          canModify={canModify}
          suppliers={toSupplierOptions(operations.suppliers)}
          warehouses={toWarehouseOptions(operations.warehouses)}
          emptyText={
            filter !== "toate"
              ? "Nicio vânzare pentru filtrul ales."
              : isToday
                ? "Nicio vânzare înregistrată azi."
                : "Nicio vânzare în ziua aleasă."
          }
        />
      </div>
    </section>
  );
}
