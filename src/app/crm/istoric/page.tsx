import Link from "next/link";
import { Suspense } from "react";
import { Search } from "lucide-react";
import { RestoreButton } from "@/app/istoric/restore-button";
import { AuditDetails } from "@/app/istoric/audit-details";
import { getAuditData, type AuditData, type AuditRow, type AuditSearchParams } from "@/lib/audit/queries";
import { crmAuditHref, crmSectionHref } from "@/lib/crm/urls";
import { CrmHeader } from "../_components/section-header";
import { requireCrmSection } from "../_components/guard";
import {
  FilterReset,
  FilterSubmit,
  Pagination,
  StatusBadge,
  TableCell,
  TableHead,
  WorkspaceSkeleton,
  filterControlCls,
  type BadgeTone,
} from "../_components/ui";
import { dateTimeFormat, formatNumber } from "../_components/format";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<AuditSearchParams>;
}) {
  const appUser = await requireCrmSection("istoric");
  const params = await searchParams;
  const dataPromise = getAuditData(params);
  const key = [params.doc, params.act, params.ent, params.q, params.page].join(":");

  return (
    <>
      <CrmHeader section="istoric" role={appUser.role} />
      <Suspense key={key} fallback={<WorkspaceSkeleton rows={8} />}>
        <Loader dataPromise={dataPromise} />
      </Suspense>
    </>
  );
}

async function Loader({ dataPromise }: { dataPromise: Promise<AuditData> }) {
  const data = await dataPromise;
  return <AuditWorkspace data={data} />;
}

const AUDIT_ACTION_META: Record<string, { label: string; tone: BadgeTone }> = {
  CREATE: { label: "Creare", tone: "green" },
  UPDATE: { label: "Editare", tone: "blue" },
  DELETE: { label: "Ștergere", tone: "red" },
};

const AUDIT_ENTITY_LABEL: Record<string, string> = {
  StockDocument: "Operațiune stoc",
  Product: "Produs",
  Partner: "Partener",
  PartnerPayment: "Încasare datorie",
  PaymentAccount: "Cont de plată",
  ExternalOrder: "Comandă externă",
  PendingOperation: "Cerere aprobare",
  AppUser: "Utilizator",
  Warehouse: "Depozit",
  Brand: "Marcă",
  CarModel: "Model auto",
  ProductType: "Tip piesă",
  VehicleFitment: "Compatibilitate",
};

function AuditWorkspace({ data }: { data: AuditData }) {
  const filters: { key: string | undefined; label: string }[] = [
    { key: undefined, label: "Toate" },
    { key: "CREATE", label: "Creări" },
    { key: "UPDATE", label: "Editări" },
    { key: "DELETE", label: "Ștergeri" },
  ];

  const hasExtraFilters = Boolean(
    data.filters.doc || data.filters.act || data.filters.ent || data.filters.q,
  );
  const start = data.total === 0 ? 0 : (data.page - 1) * data.pageSize + 1;
  const end = Math.min(data.page * data.pageSize, data.total);

  return (
    <section className="motion-page grid grid-cols-1 gap-4 p-4 lg:px-6 lg:py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-(--c-line) bg-(--c-surface) p-0.5">
            {filters.map((filter) => {
              const active = data.filters.act === filter.key;
              const href = crmAuditHref({
                act: filter.key,
                doc: data.filters.doc,
                ent: data.filters.ent,
                q: data.filters.q,
              });
              return (
                <Link
                  key={filter.label}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                    active ? "bg-(--c-accent) text-white" : "text-(--c-muted) hover:bg-(--c-hover) hover:text-(--c-ink)"
                  }`}
                >
                  {filter.label}
                </Link>
              );
            })}
          </div>
          {data.filters.doc ? <StatusBadge tone="blue">Un singur document</StatusBadge> : null}
        </div>

        <form action="/crm/istoric" method="get" className="flex flex-wrap items-center gap-2">
          {data.filters.act ? <input type="hidden" name="act" value={data.filters.act} /> : null}
          {data.filters.doc ? <input type="hidden" name="doc" value={data.filters.doc} /> : null}
          <label className="relative w-full sm:w-60">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-(--c-muted-2)"
              aria-hidden="true"
            />
            <span className="sr-only">Caută în jurnal</span>
            <input
              type="search"
              name="q"
              defaultValue={data.filters.q ?? ""}
              placeholder="Caută acțiune, produs, om..."
              className={`${filterControlCls} w-full pl-8`}
            />
          </label>
          <select
            name="ent"
            aria-label="Tip înregistrare"
            defaultValue={data.filters.ent ?? ""}
            className={filterControlCls}
          >
            <option value="">Toate tipurile</option>
            {Object.entries(AUDIT_ENTITY_LABEL).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
          <FilterSubmit label="Filtrează" />
          {hasExtraFilters ? <FilterReset href={crmSectionHref("istoric")} /> : null}
        </form>
      </div>

      <div className="overflow-hidden crm-card">
        <div className="overflow-x-auto">
          <table className="crm-table w-full min-w-[820px] border-collapse text-left text-sm">
            <thead className="border-b border-(--c-line) bg-(--c-surface-2)">
              <tr>
                <TableHead>Data și ora</TableHead>
                <TableHead secondary>Utilizator</TableHead>
                <TableHead>Acțiune</TableHead>
                <TableHead>Ce s-a întâmplat</TableHead>
                <TableHead align="right">Detalii</TableHead>
              </tr>
            </thead>
            <tbody>
              {data.entries.length > 0 ? (
                data.entries.map((entry) => <AuditRowView key={entry.id} entry={entry} />)
              ) : (
                <tr>
                  <td className="px-3 py-12 text-center text-(--c-muted)" colSpan={5}>
                    Nu există intrări în jurnal pentru filtrele curente.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="border-t border-(--c-line) px-4 py-3">
          <Pagination
            page={data.page}
            pageCount={data.pageCount}
            hrefFor={(target) =>
              crmAuditHref({
                act: data.filters.act,
                doc: data.filters.doc,
                ent: data.filters.ent,
                q: data.filters.q,
                page: target,
              })
            }
            summary={`${start}–${end} din ${formatNumber(data.total)} intrări`}
          />
        </div>
      </div>
    </section>
  );
}

function AuditRowView({ entry }: { entry: AuditRow }) {
  const meta = AUDIT_ACTION_META[entry.action] ?? {
    label: entry.action,
    tone: "gray" as const,
  };
  const canRestore =
    entry.action === "DELETE" &&
    entry.entity === "StockDocument" &&
    entry.hasDeletedSnapshot &&
    !entry.restoredDocumentId;

  return (
    <tr className="motion-table-row border-t border-(--c-line-2) align-top hover:bg-(--c-surface-2)">
      <TableCell className="whitespace-nowrap tabular-nums text-(--c-muted)">
        {dateTimeFormat.format(entry.createdAt)}
      </TableCell>
      <TableCell secondary>
        <p className="font-medium">{entry.userName || entry.userEmail || "—"}</p>
        {entry.userName && entry.userEmail ? (
          <p className="mt-0.5 text-xs text-(--c-muted-2)">{entry.userEmail}</p>
        ) : null}
      </TableCell>
      <TableCell>
        <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>
        <p className="mt-1 text-xs text-(--c-muted-2)">
          {AUDIT_ENTITY_LABEL[entry.entity] ?? entry.entity}
        </p>
      </TableCell>
      <TableCell>{entry.summary}</TableCell>
      <TableCell align="right">
        <div className="flex flex-col items-end gap-2">
          {canRestore ? <RestoreButton auditId={entry.id} title={entry.summary} /> : null}
          {entry.restoredDocumentId ? (
            <StatusBadge tone="green">Restaurat</StatusBadge>
          ) : null}
          {entry.hasDetails ? (
            <AuditDetails id={entry.id} />
          ) : (
            <span className="text-xs text-(--c-muted-2)">—</span>
          )}
        </div>
      </TableCell>
    </tr>
  );
}

