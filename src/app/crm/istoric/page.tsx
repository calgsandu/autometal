import Link from "next/link";
import { Suspense } from "react";
import { FileText, Search } from "lucide-react";
import { RestoreButton } from "@/app/istoric/restore-button";
import { AuditDetails } from "@/app/istoric/audit-details";
import { AUDIT_ENTITIES, getAuditData, type AuditData, type AuditRow, type AuditSearchParams } from "@/lib/audit/queries";
import { crmAuditHref, crmSectionHref } from "@/lib/crm/urls";
import { BarStrip, StripLegend } from "../_components/bar-strip";
import { CrmHeader } from "../_components/section-header";
import { requireCrmSection } from "../_components/guard";
import {
  BandFigure,
  EmptyState,
  FilterField,
  FilterReset,
  FilterSubmit,
  FilterTabs,
  Pagination,
  StatusBadge,
  WorkspaceSkeleton,
  filterControlCls,
  partToneCls,
  type PartTone,
} from "../_components/ui";
import { CRM_TIME_ZONE, countOf, formatChisinauDay, formatNumber } from "../_components/format";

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
  const key = [params.doc, params.act, params.ent, params.zi, params.q, params.page].join(":");

  return (
    <>
      <CrmHeader
        section="istoric"
        role={appUser.role}
        hero={
          <Suspense fallback={<div aria-hidden="true" className="skeleton-pulse mt-4 h-56 rounded-[0.375rem] bg-(--c-surface)" />}>
            <AuditBand dataPromise={dataPromise} />
          </Suspense>
        }
      />
      <Suspense key={key} fallback={<WorkspaceSkeleton rows={8} />}>
        <Loader dataPromise={dataPromise} />
      </Suspense>
    </>
  );
}

const ACTIONS: Record<string, { label: string; plural: string; tone: PartTone }> = {
  CREATE: { label: "Creare", plural: "Creări", tone: "green" },
  UPDATE: { label: "Editare", plural: "Editări", tone: "blue" },
  DELETE: { label: "Ștergere", plural: "Ștergeri", tone: "red" },
};

const dayFormat = new Intl.DateTimeFormat("ro-MD", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
const timeFormat = new Intl.DateTimeFormat("ro-MD", { timeZone: CRM_TIME_ZONE, hour: "2-digit", minute: "2-digit" });

/** „joi, 26 noiembrie", iar pentru anii trecuți și anul. */
function dayTitle(key: string) {
  const year = key.slice(0, 4);
  return `${dayFormat.format(new Date(`${key}T00:00:00Z`))}${year === formatChisinauDay().slice(0, 4) ? "" : ` ${year}`}`;
}

const changesOf = (count: number) => countOf(count, "o modificare", "modificări");

/** Zilele în care s-a lucrat: apeși o bară și rămâi cu ziua ei. Roșul e ce s-a șters. */
async function AuditBand({ dataPromise }: { dataPromise: Promise<AuditData> }) {
  const { days, filters, restorable, total } = await dataPromise;
  const known = filters.zi && /^\d{4}-\d{2}-\d{2}$/.test(filters.zi) && !Number.isNaN(Date.parse(filters.zi));
  return (
    <div className="crm-strip-deleted mt-4 grid gap-3">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
        <BandFigure
          label={known ? `Pe ${dayTitle(filters.zi!)}` : "În jurnal"}
          value={changesOf(total)}
          note={
            restorable > 0 ? (
              <Link href={crmAuditHref({ act: "DELETE", ent: "StockDocument" })} scroll={false} className="underline decoration-(--c-line-strong) underline-offset-4 hover:decoration-current">
                {countOf(restorable, "un document șters se poate restaura", "documente șterse se pot restaura")}
              </Link>
            ) : null
          }
        />
        <StripLegend items={[{ label: "Modificări" }, { label: "Din care ștergeri", part: true }]} />
      </div>
      <BarStrip
        label="Modificări pe zile"
        format={formatNumber}
        bars={days.map((day) => ({
          key: day.day,
          label: `${day.day.slice(8)}.${day.day.slice(5, 7)}`,
          value: day.total,
          part: day.deleted,
          tip: `${dayTitle(day.day)}: ${changesOf(day.total)}${day.deleted > 0 ? `, ${countOf(day.deleted, "o ștergere", "ștergeri")}` : ""}`,
          href: crmAuditHref({ zi: day.day === filters.zi ? undefined : day.day, act: filters.act, ent: filters.ent, q: filters.q }),
          current: day.day === filters.zi,
        }))}
      />
    </div>
  );
}

async function Loader({ dataPromise }: { dataPromise: Promise<AuditData> }) {
  const data = await dataPromise;
  const { filters, counts } = data;
  const filtered = Boolean(filters.doc || filters.act || filters.ent || filters.zi || filters.q);
  const start = data.total === 0 ? 0 : (data.page - 1) * data.pageSize + 1;
  const end = Math.min(data.page * data.pageSize, data.total);
  const days = Map.groupBy(data.entries, (entry) => formatChisinauDay(entry.createdAt));

  return (
    <section className="motion-page grid grid-cols-1 gap-3 p-4 lg:px-6">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 max-w-full flex-wrap items-center gap-x-4 gap-y-2">
          <FilterTabs
            label="Ce fel de modificare"
            tabs={[
              { key: "toate", label: "Toate", href: crmAuditHref({ ...filters, act: undefined }), active: !filters.act },
              ...Object.entries(ACTIONS).map(([key, action]) => ({
                key,
                label: action.plural,
                tone: action.tone,
                count: counts[key as keyof typeof counts] ?? 0,
                href: crmAuditHref({ ...filters, act: key }),
                active: filters.act === key,
              })),
            ]}
          />
          {filters.doc ? <StatusBadge tone="blue">Un singur document</StatusBadge> : null}
        </div>

        <form action="/crm/istoric" method="get" className="flex flex-wrap items-center gap-2">
          {filters.act ? <input type="hidden" name="act" value={filters.act} /> : null}
          {filters.doc ? <input type="hidden" name="doc" value={filters.doc} /> : null}
          {filters.zi ? <input type="hidden" name="zi" value={filters.zi} /> : null}
          <FilterField icon={<Search />} label="Caută în jurnal" active={Boolean(filters.q)}>
            <input
              type="search"
              name="q"
              defaultValue={filters.q ?? ""}
              placeholder="Piesă, document, om"
              className={`${filterControlCls} w-40 cursor-text sm:w-52`}
            />
          </FilterField>
          <FilterField icon={<FileText />} label="Ce s-a modificat" active={Boolean(filters.ent)}>
            <select name="ent" defaultValue={filters.ent ?? ""} className={`${filterControlCls} max-w-44`}>
              <option value="">Orice</option>
              {Object.entries(AUDIT_ENTITIES).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </FilterField>
          <FilterSubmit label="Filtrează" />
          {filtered ? <FilterReset href={crmSectionHref("istoric")} /> : null}
        </form>
      </div>

      {data.entries.length === 0 ? (
        <div className="crm-card">
          <EmptyState title={filtered ? "Nicio modificare găsită" : "Jurnalul e gol"} part="p45113-1">
            {filtered
              ? "Nimic din jurnal nu trece de filtrele astea. Scoate ziua sau tipul și caută din nou."
              : "Fiecare creare, editare și ștergere se scrie aici singură, cu ora și omul care a făcut-o."}
          </EmptyState>
        </div>
      ) : null}
      {[...days].map(([key, entries]) => (
        <section key={key} className="overflow-hidden crm-card">
          <h2 className="border-b border-(--c-line-2) px-4 py-2 font-semibold first-letter:uppercase">{dayTitle(key)}</h2>
          <ol className="crm-log py-1.5 text-sm">
            {entries.map((entry) => <Entry key={entry.id} entry={entry} />)}
          </ol>
        </section>
      ))}

      <Pagination
        page={data.page}
        pageCount={data.pageCount}
        hrefFor={(target) => crmAuditHref({ ...filters, page: target })}
        summary={data.total > data.pageSize ? `${start}–${end} din ${formatNumber(data.total)}` : null}
      />
    </section>
  );
}

function Entry({ entry }: { entry: AuditRow }) {
  const action = ACTIONS[entry.action];
  const canRestore =
    entry.action === "DELETE" &&
    entry.entity === "StockDocument" &&
    entry.hasDeletedSnapshot &&
    !entry.restoredDocumentId;

  return (
    <li className="grid grid-cols-[2.75rem_0.625rem_minmax(0,1fr)_auto] items-start gap-x-3 px-4 py-1.5">
      <time dateTime={entry.createdAt.toISOString()} className="tabular-nums text-(--c-muted)">{timeFormat.format(entry.createdAt)}</time>
      <span className={`crm-log-dot ${partToneCls[action.tone]}`} aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-pretty font-medium">{entry.summary}</p>
        <div className="flex flex-wrap gap-x-3 text-(--c-muted)">
          <p>
            {action.label.toLowerCase()} {(AUDIT_ENTITIES[entry.entity] ?? "Altă înregistrare").toLowerCase()},{" "}
            <span title={entry.userEmail ?? undefined}>{entry.userName || entry.userEmail || "automat"}</span>
          </p>
          {entry.hasDetails ? <AuditDetails id={entry.id} /> : null}
        </div>
      </div>
      {canRestore ? (
        <RestoreButton auditId={entry.id} title={entry.summary} />
      ) : entry.restoredDocumentId ? (
        <StatusBadge tone="green">Restaurat</StatusBadge>
      ) : (
        <span />
      )}
    </li>
  );
}
