import { Suspense } from "react";
import { ExternalOrderDialog } from "@/app/external-orders/external-order-dialog";
import { ExternalOrdersWorkspace } from "@/app/external-orders/external-orders-workspace";
import { getExternalOrdersData, type ExternalOrdersData } from "@/lib/external-orders/queries";
import { orderMargin, orderTotal } from "@/lib/external-orders/status";
import { canWriteCatalog } from "@/lib/roles";
import { CrmHeader } from "../_components/section-header";
import { requireCrmSection } from "../_components/guard";
import { formatMoney, formatNumber } from "../_components/format";
import { BandFigure, BandStats, ButtonSkeleton, WorkspaceSkeleton } from "../_components/ui";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function ExternalOrdersPage() {
  const appUser = await requireCrmSection("la-comanda");
  const canModify = canWriteCatalog(appUser.role);
  const dataPromise = getExternalOrdersData();

  return (
    <>
      <CrmHeader
        section="la-comanda"
        role={appUser.role}
        hero={
          <Suspense fallback={<div aria-hidden="true" className="skeleton-pulse mt-4 h-[4.75rem] rounded-[0.375rem] bg-(--c-surface)" />}>
            <OrdersBand dataPromise={dataPromise} />
          </Suspense>
        }
      >
        <Suspense fallback={<ButtonSkeleton />}>
          <HeaderAction dataPromise={dataPromise} canModify={canModify} />
        </Suspense>
      </CrmHeader>
      <Suspense fallback={<WorkspaceSkeleton rows={5} />}>
        <Loader dataPromise={dataPromise} canModify={canModify} />
      </Suspense>
    </>
  );
}

async function HeaderAction({
  dataPromise,
  canModify,
}: {
  dataPromise: Promise<ExternalOrdersData>;
  canModify: boolean;
}) {
  const data = await dataPromise;
  return (
    <ExternalOrderDialog
      suppliers={data.suppliers}
      canCreateSupplier={canModify}
      openFromUrl
      triggerLabel="Comandă nouă"
    />
  );
}

/** Piesele aduse pentru clienți: câte sunt pe drum, câți bani și câte așteaptă la noi. */
async function OrdersBand({ dataPromise }: { dataPromise: Promise<ExternalOrdersData> }) {
  const { active, archive } = await dataPromise;
  const delivered = archive.filter((order) => order.status === "LIVRAT");
  const worth = active.reduce((sum, order) => sum + orderTotal(order), 0);

  return (
    <div className="mt-4 flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
      <BandFigure
        label="Comenzi în lucru"
        value={formatNumber(active.length)}
        note={worth > 0 ? `${formatMoney(worth)} lei, dacă se predau toate` : undefined}
      />
      <BandStats
        stats={[
          { label: "Sosite, de predat", value: formatNumber(active.filter((order) => order.status === "RECEPTIONAT").length) },
          { label: "Predate", value: formatNumber(delivered.length) },
          { label: "Câștig din ele", value: `${formatMoney(delivered.reduce((sum, order) => sum + (orderMargin(order) ?? 0), 0))} lei` },
        ]}
      />
    </div>
  );
}

async function Loader({
  dataPromise,
  canModify,
}: {
  dataPromise: Promise<ExternalOrdersData>;
  canModify: boolean;
}) {
  const data = await dataPromise;
  return <ExternalOrdersWorkspace canDelete={canModify} data={data} />;
}
