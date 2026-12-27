import { Clock, XCircle } from "lucide-react";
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
import { DayStrip } from "../_components/day-strip";
import { paymentTone } from "../_components/payment-parts";
import { BandFigure, BandStats, EmptyState, FilterTabs, StatusBadge, WorkspaceSkeleton } from "../_components/ui";
import {
  RecentDocumentsTable,
  SalesRegisterExport,
  documentTotalLei,
} from "../_components/documents-table";
import { toCustomerOptions, toSupplierOptions, toWarehouseOptions } from "../_components/operations-options";
import { countOf, dateTimeFormat, formatMoney, formatNumber } from "../_components/format";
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
      <CrmHeader
        section="vanzari"
        role={appUser.role}
        hero={
          <Suspense
            key={day ?? "azi"}
            fallback={<div aria-hidden="true" className="skeleton-pulse mt-4 h-40 rounded-[0.375rem] bg-(--c-surface)" />}
          >
            <SalesBand salesDayPromise={salesDayPromise} />
          </Suspense>
        }
      >
        <Suspense fallback={null}>
          <SalesActions
            operationsPromise={operationsPromise}
            salesDayPromise={salesDayPromise}
            canModify={canModify}
            canSell={canSell}
          />
        </Suspense>
      </CrmHeader>
      <Suspense key={`${day ?? "azi"}:${filter}`} fallback={<WorkspaceSkeleton filters={3} rows={5} />}>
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

const dayLabelFormat = new Intl.DateTimeFormat("ro-MD", {
  timeZone: "Europe/Chisinau",
  weekday: "long",
  day: "numeric",
  month: "long",
});
const monthLabelFormat = new Intl.DateTimeFormat("ro-MD", {
  timeZone: "Europe/Chisinau",
  month: "long",
});

type SaleMethod = SalesDayData["sales"][number]["paymentMethod"];

const saleFilters = [
  { id: "toate", label: "Toate", method: undefined },
  { id: "numerar", label: "Numerar", method: "CASH" },
  { id: "card", label: "Card", method: "CARD" },
  { id: "transfer", label: "Transfer", method: "TRANSFER" },
  { id: "datorie", label: "Pe datorie", method: "CREDIT" },
  { id: "nespecificat", label: "Nespecificat", method: null },
] as const satisfies { id: string; label: string; method: SaleMethod | undefined }[];
type SaleFilterId = (typeof saleFilters)[number]["id"];

/** Banii zilei și, lângă ei, zilele din jur: se vede dintr-o privire dacă a fost una bună. */
async function SalesBand({ salesDayPromise }: { salesDayPromise: Promise<SalesDayData> }) {
  const { dayKey, sales, monthCount, monthLei } = await salesDayPromise;
  const dayLei = sales.reduce((total, sale) => total + documentTotalLei(sale), 0);
  const pieces = sales.reduce((total, sale) => total + sale.lines.reduce((sum, line) => sum + line.quantity, 0), 0);
  const date = new Date(`${dayKey}T12:00:00`);
  const isToday = dayKey === formatDateInputValue(new Date());

  return (
    <div className="mt-4 grid items-end gap-x-12 gap-y-5 lg:grid-cols-[auto_minmax(0,1fr)]">
      <div className="grid gap-4">
        <BandFigure
          label={isToday ? `Azi, ${dayLabelFormat.format(date)}` : dayLabelFormat.format(date)}
          value={`${formatMoney(dayLei)} lei`}
          note={
            sales.length === 0
              ? "nicio vânzare"
              : `${countOf(sales.length, "o vânzare", "vânzări")}, ${countOf(pieces, "o piesă", "piese")}`
          }
        />
        <BandStats
          stats={[
            ...(sales.length > 1 ? [{ label: "Vânzarea medie", value: `${formatNumber(dayLei / sales.length)} lei` }] : []),
            {
              label: `Toată luna ${monthLabelFormat.format(date)}`,
              value: `${formatNumber(monthLei)} lei`,
              hint: countOf(monthCount, "o vânzare", "vânzări"),
            },
          ]}
        />
      </div>
      <DayStrip dayKey={dayKey} basePath="/crm/vanzari" />
    </div>
  );
}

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
  const { dayKey, sales } = salesDay;
  const isToday = dayKey === formatDateInputValue(new Date());
  const matching = (method: SaleMethod | undefined) =>
    method === undefined ? sales : sales.filter((sale) => sale.paymentMethod === method);
  const visibleFilters = saleFilters.filter(
    ({ id, method }) => id === "toate" || id === filter || matching(method).length > 0,
  );
  const shown = matching(saleFilters.find((item) => item.id === filter)?.method);

  return (
    <section className="motion-page grid grid-cols-1 gap-3 p-4 pt-3 lg:px-6">
      {myRequests.length > 0 ? (
        <div className="crm-card grid gap-2 p-3.5">
          <h2 className="font-semibold">Cererile mele de vânzare</h2>
          <div className="grid gap-1.5">
            {myRequests.map((req) => (
              <div
                key={req.id}
                className={`flex flex-wrap items-center justify-between gap-2 rounded-[0.375rem] border px-3 py-2 text-sm ${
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
                      Trimisă {dateTimeFormat.format(req.createdAt)}, așteaptă confirmarea directorului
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

      {sales.length > 0 ? (
        <FilterTabs
          label="Vânzări după plată"
          tabs={visibleFilters.map(({ id, label, method }) => {
            const list = matching(method);
            const query = new URLSearchParams();
            if (!isToday) query.set("day", dayKey);
            if (id !== "toate") query.set("filtru", id);
            const search = query.toString();
            return {
              key: id,
              href: search ? `/crm/vanzari?${search}` : "/crm/vanzari",
              label,
              count: list.length,
              active: id === filter,
              ...(method === undefined
                ? {}
                : {
                    tone: paymentTone(method),
                    note: `${formatNumber(list.reduce((total, sale) => total + documentTotalLei(sale), 0))} lei`,
                  }),
            };
          })}
        />
      ) : null}
      <RecentDocumentsTable
        documents={shown}
        canModify={canModify}
        suppliers={toSupplierOptions(operations.suppliers)}
        warehouses={toWarehouseOptions(operations.warehouses)}
        sameDay
        emptyText={
          sales.length > 0 ? (
            <EmptyState title="Nicio vânzare plătită așa" part="p41702-1">
              Alege altă metodă de plată sau „Toate”.
            </EmptyState>
          ) : (
            <EmptyState title={isToday ? "Încă nicio vânzare azi" : "Nicio vânzare în ziua asta"} part="p41702-1">
              {isToday
                ? "Prima vânzare a zilei apare aici imediat ce o salvezi."
                : "Apasă o bară de sus ca să treci la altă zi."}
            </EmptyState>
          )
        }
      />
    </section>
  );
}
