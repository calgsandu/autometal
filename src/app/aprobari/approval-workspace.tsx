import Link from "next/link";
import { ApproveButton, RejectButton } from "@/app/aprobari/approval-buttons";
import { countOf, dateTimeFormat, formatDate, formatMoney, formatNumber } from "@/app/crm/_components/format";
import { EmptyState, PartThumb, StatusBadge, TableCell, TableHead } from "@/app/crm/_components/ui";
import type { ApprovalsData } from "@/lib/audit/queries";
import { salePaymentMethodLabel } from "@/lib/operations/sale-payment-method";
import { getPhotoOf, type PhotoOf } from "@/lib/vitrina/photos";

type ApprovalItem = ApprovalsData["pending"][number];

export async function ApprovalWorkspace({ data }: { data: ApprovalsData }) {
  const photoOf = await getPhotoOf();
  const decided = [...data.approved, ...data.rejected].sort(
    (a, b) => (b.reviewedAt?.getTime() ?? 0) - (a.reviewedAt?.getTime() ?? 0),
  );

  return (
    <section className="motion-page grid grid-cols-1 gap-4 p-4 lg:px-6">
      {data.pending.length === 0 ? (
        <div className="crm-card">
          <EmptyState title="Nimic de aprobat" part="p14921-1w">
            Când un angajat face o vânzare sau predă marfa de pe o proformă, cererea vine aici. Stocul se mișcă abia după ce o aprobi.
          </EmptyState>
        </div>
      ) : (
        data.pending.map((entry) => <Request key={entry.id} entry={entry} photoOf={photoOf} />)
      )}
      {decided.length > 0 ? <Decided entries={decided} /> : null}
    </section>
  );
}

/** O cerere: cine, cui, câți bani, apoi piesele cu ce ar putea opri aprobarea. */
function Request({ entry, photoOf }: { entry: ApprovalItem; photoOf: PhotoOf }) {
  const { details } = entry;
  const who = entry.requestedByName || entry.requestedByEmail || "Un angajat";
  const facts = [
    `din ${details.warehouseName}`,
    details.kind === "SALE" ? `plată: ${salePaymentMethodLabel(entry.details.kind === "SALE" ? entry.details.paymentMethod : null).toLowerCase()}` : null,
    details.kind === "SALE" && details.discountPercent ? `discount ${details.discountPercent}%` : null,
    details.kind === "SALE" && details.externalNumber ? `factura ${details.externalNumber}` : null,
    details.kind === "SALE" ? `cu data de ${formatDate(new Date(`${details.documentDate}T12:00:00`))}` : null,
  ].filter(Boolean);

  return (
    <article className="overflow-hidden crm-card">
      <header className="flex flex-wrap items-start gap-x-8 gap-y-3 p-4">
        <div className="mr-auto min-w-0 max-w-[70ch]">
          <h2 className="text-pretty text-base font-semibold">
            {who} {details.kind === "SALE" ? "vrea să vândă către" : `vrea să predea proforma #${details.accountNumber ?? "?"} către`} {details.customerName}
          </h2>
          <p className="text-pretty text-sm text-(--c-muted)">
            {facts.join(", ")}. Cerut {dateTimeFormat.format(entry.createdAt)}.
          </p>
          {details.kind === "SALE" && details.notes ? <p className="mt-1 text-pretty text-sm">„{details.notes}”</p> : null}
        </div>
        <p className="v-display text-[1.75rem] leading-none tabular-nums sm:pt-1">{formatMoney(details.totalLei)} lei</p>
        <div className="flex flex-wrap items-start justify-end gap-2 max-sm:w-full">
          <RejectButton operationId={entry.id} />
          <ApproveButton operationId={entry.id} />
        </div>
      </header>

      {entry.lastError ? (
        <p role="alert" className="mx-4 mb-3 rounded-[0.375rem] bg-(--c-red-soft) px-3 py-2 text-sm text-(--c-red)">
          Ultima încercare nu a putut fi aplicată: {entry.lastError}
        </p>
      ) : null}

      <ul className="border-t border-(--c-line-2) text-sm">
        {details.lines.map((line, index) => {
          const belowCost = line.costLei !== null && line.costLei > 0 && line.unitPriceLei < line.costLei;
          const offShelf = line.catalogPriceLei !== null ? Math.round((line.catalogPriceLei - line.unitPriceLei) * 100) / 100 : 0;
          const missing = line.availableStock !== null && line.availableStock < line.quantity;
          return (
            <li
              key={`${line.productId ?? "ext"}-${index}`}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-1.5 border-t border-(--c-line-2) px-4 py-2 first:border-t-0 md:grid-cols-[minmax(0,1fr)_10rem_9rem_7rem]"
            >
              <div className="flex min-w-0 items-center gap-3 leading-snug">
                <PartThumb src={photoOf({ id: line.productId ?? undefined, code: line.code })} />
                <span className="min-w-0">
                  {line.code ? <span className="font-semibold">{line.code} </span> : null}
                  {line.name}
                  {line.car ? <span className="block text-xs text-(--c-muted)">{line.car}</span> : null}
                </span>
              </div>
              <div className="max-md:order-2">
                {line.availableStock === null ? (
                  <span className="text-xs text-(--c-muted)">piesă de la furnizor</span>
                ) : missing ? (
                  <StatusBadge tone="red">ai doar {formatNumber(line.availableStock)} din {line.quantity}</StatusBadge>
                ) : (
                  <span className="text-xs text-(--c-muted)">{countOf(line.availableStock, "o bucată", "bucăți")} pe stoc</span>
                )}
              </div>
              <div className="text-right tabular-nums max-md:order-2">
                {line.quantity} × {formatMoney(line.unitPriceLei)}
                {belowCost ? (
                  <span className="block text-xs font-semibold text-(--c-red)">sub cost, {formatMoney(line.costLei)} lei</span>
                ) : offShelf > 0 ? (
                  <span className="block text-xs text-(--c-muted)">{formatMoney(offShelf)} sub raft</span>
                ) : null}
              </div>
              <div className="text-right font-semibold tabular-nums">{formatMoney(line.quantity * line.unitPriceLei)} lei</div>
            </li>
          );
        })}
      </ul>
    </article>
  );
}

/** Ce s-a hotărât deja, de cine și de ce. */
function Decided({ entries }: { entries: ApprovalItem[] }) {
  return (
    <section className="overflow-hidden crm-card">
      <h2 className="px-4 pb-2 pt-3 font-semibold">Hotărâte recent</h2>
      <table className="crm-table w-full border-collapse text-left text-sm">
        <thead className="border-y border-(--c-line-2) bg-(--c-surface-2)">
          <tr>
            <TableHead>Cererea</TableHead>
            <TableHead secondary>Cerută de</TableHead>
            <TableHead>Hotărârea</TableHead>
            <TableHead align="right">Total</TableHead>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => (
            <tr key={entry.id} className="motion-table-row border-t border-(--c-line-2) first:border-t-0 hover:bg-(--c-surface-2)">
              <TableCell>
                <span className="font-semibold">{entry.details.customerName}</span>
                <span className="block text-xs text-(--c-muted)">
                  {entry.details.kind === "SALE" ? "vânzare" : `proforma #${entry.details.accountNumber ?? "?"}`},{" "}
                  {countOf(entry.details.lines.length, "o piesă", "piese")}, din {entry.details.warehouseName}
                </span>
              </TableCell>
              <TableCell secondary>
                {entry.requestedByName || entry.requestedByEmail || "Angajat"}
                <span className="block text-xs text-(--c-muted)">{dateTimeFormat.format(entry.createdAt)}</span>
              </TableCell>
              <TableCell>
                {entry.status === "APPROVED" ? <StatusBadge tone="green">Aprobată</StatusBadge> : <StatusBadge tone="red">Respinsă</StatusBadge>}
                <span className="block text-xs text-(--c-muted)">
                  {entry.reviewNote ? <span className="text-(--c-ink)">{entry.reviewNote.replace(/[.\s]+$/, "")}. </span> : null}
                  {entry.reviewedByName || "Director"}
                  {entry.reviewedAt ? `, ${dateTimeFormat.format(entry.reviewedAt)}` : ""}
                </span>
                {entry.status === "APPROVED" && entry.appliedEntityId ? (
                  <Link href={`/crm/istoric?doc=${entry.appliedEntityId}`} className="text-xs font-semibold text-(--c-accent-strong) underline-offset-4 hover:underline">
                    Vezi documentul
                  </Link>
                ) : null}
              </TableCell>
              <TableCell align="right" className="whitespace-nowrap font-semibold tabular-nums">{formatMoney(entry.details.totalLei)} lei</TableCell>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
