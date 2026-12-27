import Link from "next/link";
import { Suspense } from "react";
import { AdminDeleteButton, FitmentDialog } from "@/app/admin/admin-dialogs";
import { deleteFitmentAction } from "@/app/admin/actions";
import { getCatalogAdminData, type CatalogAdminData, type FitmentRow, type ModelRow } from "@/lib/admin/queries";
import { crmCatalogPageHref } from "@/lib/crm/urls";
import { canWriteCatalog } from "@/lib/roles";
import { displayName } from "@/lib/vitrina/display-name";
import { BarStrip } from "../_components/bar-strip";
import { CrmHeader } from "../_components/section-header";
import { requireCrmSection } from "../_components/guard";
import { BrandHead, BrandJump, ModelThumb, brandAnchor } from "../_components/nomenclature";
import { BandFigure, ButtonSkeleton, EmptyState, WorkspaceSkeleton } from "../_components/ui";
import { countOf, formatNumber } from "../_components/format";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function FitmentsPage() {
  const appUser = await requireCrmSection("compatibilitati");
  const canModify = canWriteCatalog(appUser.role);
  const dataPromise = getCatalogAdminData("compatibilitati");

  return (
    <>
      <CrmHeader
        section="compatibilitati"
        role={appUser.role}
        hero={
          <Suspense fallback={<div aria-hidden="true" className="skeleton-pulse mt-4 h-56 rounded-[0.375rem] bg-(--c-surface)" />}>
            <YearsBand dataPromise={dataPromise} />
          </Suspense>
        }
      >
        {canModify ? (
          <Suspense fallback={<ButtonSkeleton />}>
            <AddFitmentButton dataPromise={dataPromise} />
          </Suspense>
        ) : null}
      </CrmHeader>
      <Suspense fallback={<WorkspaceSkeleton rows={8} />}>
        <Loader dataPromise={dataPromise} canModify={canModify} />
      </Suspense>
    </>
  );
}

const partsOf = (count: number) => countOf(count, "o piesă", "piese");

/** Vârsta mașinilor pentru care avem piese: apeși un an și vezi piesele lui. */
async function YearsBand({ dataPromise }: { dataPromise: Promise<CatalogAdminData> }) {
  const { years, brands, fitments } = await dataPromise;
  const best = years.reduce((max, row) => (row.parts > max.parts ? row : max), { year: 0, parts: 0 });
  const withFitments = brands.filter((brand) => fitments.some((fitment) => fitment.carModel.brandId === brand.id));
  return (
    <div className="mt-4">
      {best.parts > 0 ? (
        <>
          <BandFigure
            label="Cele mai multe piese avem pentru mașinile din"
            value={String(best.year)}
            note={partsOf(best.parts)}
          />
          <BarStrip
            label="Piese potrivite, după anul mașinii"
            format={formatNumber}
            phoneBars={years.length}
            bars={years.map((row) => ({
              key: String(row.year),
              label: row.year % 5 === 0 ? String(row.year) : "",
              value: row.parts,
              tip: `${row.year}: ${partsOf(row.parts)}`,
              href: crmCatalogPageHref({ year: String(row.year) }),
              current: row.year === best.year,
            }))}
          />
        </>
      ) : null}
      <BrandJump brands={withFitments} />
    </div>
  );
}

function fitmentModelOptions(models: ModelRow[]) {
  return models.map((m) => ({ id: m.id, label: `${m.brand.name} ${m.name}` }));
}

async function AddFitmentButton({ dataPromise }: { dataPromise: Promise<CatalogAdminData> }) {
  const data = await dataPromise;
  return (
    <FitmentDialog
      brands={data.brands}
      models={fitmentModelOptions(data.models)}
      triggerLabel="Adaugă compatibilitate"
    />
  );
}

/** Anii generației pe axa comună 1970–2030. */
function Years({ fitment }: { fitment: FitmentRow }) {
  const { yearStart, yearEnd, yearOpenEnded } = fitment;
  return (
    <span className="crm-years" aria-hidden="true">
      {yearStart ? (
        <i
          data-open={yearOpenEnded ? "" : undefined}
          style={{ "--de": yearStart, "--la": yearOpenEnded ? 2030 : (yearEnd ?? yearStart) } as React.CSSProperties}
        />
      ) : null}
    </span>
  );
}

function yearsLabel({ yearStart, yearEnd, yearOpenEnded }: FitmentRow) {
  if (!yearStart) return "Fără ani";
  return yearOpenEnded ? `din ${yearStart}` : yearEnd && yearEnd !== yearStart ? `${yearStart}–${yearEnd}` : String(yearStart);
}

async function Loader({
  dataPromise,
  canModify,
}: {
  dataPromise: Promise<CatalogAdminData>;
  canModify: boolean;
}) {
  const { brands, models, fitments } = await dataPromise;
  const options = fitmentModelOptions(models);
  const byModel = Map.groupBy(fitments, (fitment) => fitment.carModelId);

  return (
    <section className="motion-page grid grid-cols-1 gap-3 p-4 lg:px-6">
      {fitments.length === 0 ? (
        <div className="crm-card">
          <EmptyState title="Nicio compatibilitate" part="p14911-1w">
            O compatibilitate e o generație: modelul și anii lui. De ea se leagă piesele, iar clientul le găsește pe site după mașina lui.
          </EmptyState>
        </div>
      ) : null}
      {brands.map((brand) => {
        const own = models.filter((model) => model.brandId === brand.id && byModel.has(model.id));
        if (own.length === 0) return null;
        const total = own.reduce((sum, model) => sum + byModel.get(model.id)!.length, 0);
        return (
          <article key={brand.id} id={brandAnchor(brand.name)} className="scroll-mt-4 overflow-hidden crm-card">
            <BrandHead name={brand.name} note={countOf(total, "o generație", "generații")} />
            <div aria-hidden="true" className="grid grid-cols-[4.75rem_minmax(0,1fr)] gap-x-3 px-4 pt-2 max-lg:hidden">
              <div className="crm-gens col-start-2">
                <span />
                <span className="crm-years-scale">
                  {[1970, 1980, 1990, 2000, 2010, 2020].map((year) => <span key={year}>{year}</span>)}
                </span>
                <span />
              </div>
            </div>
            <ul className="crm-quiet divide-y divide-(--c-line-2) text-sm">
              {own.map((model) => (
                <li key={model.id} className="grid grid-cols-[4.75rem_minmax(0,1fr)] items-start gap-x-3 px-4 py-2">
                  <ModelThumb brand={brand.name} model={model.name} />
                  <div className="min-w-0">
                    <h3 className="font-semibold">{displayName(model.name)}</h3>
                    <ul>
                      {byModel.get(model.id)!.toSorted((a, b) => (a.yearStart ?? 0) - (b.yearStart ?? 0)).map((fitment) => {
                        const parts = Math.max(fitment._count.products, fitment._count.productFitments);
                        const label = yearsLabel(fitment);
                        return (
                          <li key={fitment.id} className="crm-gens py-1">
                            <p className="min-w-0">
                              {parts > 0 ? (
                                <Link
                                  href={crmCatalogPageHref({ brand: brand.id, model: model.id, fitment: fitment.id })}
                                  className="font-medium tabular-nums underline-offset-4 hover:underline"
                                >
                                  {label}
                                </Link>
                              ) : (
                                <span className={`font-medium tabular-nums ${fitment.yearStart ? "" : "text-(--c-muted)"}`}>{label}</span>
                              )}
                              <span className="text-(--c-muted)">, {parts > 0 ? partsOf(parts) : "nicio piesă"}</span>
                              <span className="block truncate text-xs text-(--c-muted)" title={fitment.label}>
                                {fitment.label}
                                {fitment.labelRu && fitment.labelRu !== fitment.label ? `, în rusă ${fitment.labelRu}` : ""}
                              </span>
                            </p>
                            <Years fitment={fitment} />
                            {canModify ? (
                              <div className="crm-acts flex items-center justify-end gap-1.5">
                                <FitmentDialog
                                  brands={brands}
                                  models={options}
                                  fitment={{ id: fitment.id, carModelId: fitment.carModelId, label: fitment.label, labelRu: fitment.labelRu, yearStart: fitment.yearStart, yearEnd: fitment.yearEnd, yearOpenEnded: fitment.yearOpenEnded }}
                                  triggerKind="row"
                                  triggerLabel="Editează"
                                />
                                <AdminDeleteButton action={deleteFitmentAction} id={fitment.id} confirmLabel={`compatibilitatea „${fitment.label}”`} />
                              </div>
                            ) : null}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </li>
              ))}
            </ul>
          </article>
        );
      })}
    </section>
  );
}
