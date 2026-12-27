import { Suspense } from "react";
import { ApprovalWorkspace } from "@/app/aprobari/approval-workspace";
import { getApprovalsData, type ApprovalsData } from "@/lib/audit/queries";
import { CrmHeader } from "../_components/section-header";
import { requireCrmSection } from "../_components/guard";
import { formatMoney, formatNumber } from "../_components/format";
import { BandFigure, BandStats, WorkspaceSkeleton } from "../_components/ui";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function ApprovalsPage() {
  const appUser = await requireCrmSection("aprobari");
  const dataPromise = getApprovalsData();

  return (
    <>
      <CrmHeader
        section="aprobari"
        role={appUser.role}
        hero={
          <Suspense fallback={<div aria-hidden="true" className="skeleton-pulse mt-4 h-[4.75rem] rounded-[0.375rem] bg-(--c-surface)" />}>
            <ApprovalsBand dataPromise={dataPromise} />
          </Suspense>
        }
      />
      <Suspense fallback={<WorkspaceSkeleton rows={5} />}>
        <Loader dataPromise={dataPromise} />
      </Suspense>
    </>
  );
}

async function ApprovalsBand({ dataPromise }: { dataPromise: Promise<ApprovalsData> }) {
  const { pending, approved, rejected } = await dataPromise;
  const worth = pending.reduce((sum, entry) => sum + entry.details.totalLei, 0);
  return (
    <div className="mt-4 flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
      <BandFigure
        label={pending.length === 1 ? "Cerere care te așteaptă" : "Cereri care te așteaptă"}
        value={formatNumber(pending.length)}
        note={worth > 0 ? `în valoare de ${formatMoney(worth)} lei` : "nu ai nimic de hotărât"}
      />
      <BandStats
        stats={[
          { label: "Aprobate recent", value: formatNumber(approved.length) },
          { label: "Respinse recent", value: formatNumber(rejected.length) },
        ]}
      />
    </div>
  );
}

async function Loader({ dataPromise }: { dataPromise: Promise<ApprovalsData> }) {
  const data = await dataPromise;
  return <ApprovalWorkspace data={data} />;
}
