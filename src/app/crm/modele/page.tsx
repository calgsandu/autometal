import { Suspense } from "react";
import { AdminDeleteButton, ModelDialog } from "@/app/admin/admin-dialogs";
import { deleteModelAction } from "@/app/admin/actions";
import { getCatalogAdminData, type CatalogAdminData } from "@/lib/admin/queries";
import { crmCatalogPageHref } from "@/lib/crm/urls";
import { canWriteCatalog } from "@/lib/roles";
import { displayName } from "@/lib/vitrina/display-name";
import { CrmHeader } from "../_components/section-header";
import { requireCrmSection } from "../_components/guard";
import { BrandHead, BrandJump, ModelThumb, NameRow, brandAnchor } from "../_components/nomenclature";
import { BandFigure, ButtonSkeleton, EmptyState, WorkspaceSkeleton } from "../_components/ui";
import { countOf } from "../_components/format";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function ModelsPage() {
  const appUser = await requireCrmSection("modele");
  const canModify = canWriteCatalog(appUser.role);
  const dataPromise = getCatalogAdminData("modele");

  return (
    <>
      <CrmHeader
        section="modele"
        role={appUser.role}
        hero={
          <Suspense fallback={<div aria-hidden="true" className="skeleton-pulse mt-4 h-28 rounded-[0.375rem] bg-(--c-surface)" />}>
            <ModelsBand dataPromise={dataPromise} />
          </Suspense>
        }
      >
        {canModify ? (
          <Suspense fallback={<ButtonSkeleton />}>
            <AddModelButton dataPromise={dataPromise} />
          </Suspense>
        ) : null}
      </CrmHeader>
      <Suspense fallback={<WorkspaceSkeleton rows={8} />}>
        <Loader dataPromise={dataPromise} canModify={canModify} />
      </Suspense>
    </>
  );
}

async function ModelsBand({ dataPromise }: { dataPromise: Promise<CatalogAdminData> }) {
  const { brands, models } = await dataPromise;
  const withModels = brands.filter((brand) => brand._count.models > 0);
  return (
    <div className="mt-4">
      <BandFigure
        label="În catalog"
        value={countOf(models.length, "un model", "modele")}
        note={`de la ${countOf(withModels.length, "o marcă", "mărci")}`}
      />
      <BrandJump brands={withModels} />
    </div>
  );
}

async function AddModelButton({ dataPromise }: { dataPromise: Promise<CatalogAdminData> }) {
  const data = await dataPromise;
  return (
    <ModelDialog
      brands={data.brands.map((b) => ({ id: b.id, name: b.name }))}
      triggerLabel="Adaugă model"
    />
  );
}

async function Loader({
  dataPromise,
  canModify,
}: {
  dataPromise: Promise<CatalogAdminData>;
  canModify: boolean;
}) {
  const { brands, models, parts } = await dataPromise;
  const options = brands.map((b) => ({ id: b.id, name: b.name }));

  return (
    <section className="motion-page grid grid-cols-1 gap-3 p-4 lg:px-6">
      {models.length === 0 ? (
        <div className="crm-card">
          <EmptyState title="Niciun model" part="p14921-1w">
            Adaugă modelul la marca lui, apoi generațiile cu anii lor. După ele se găsesc piesele.
          </EmptyState>
        </div>
      ) : null}
      {brands.map((brand) => {
        const own = models.filter((model) => model.brandId === brand.id);
        if (own.length === 0) return null;
        return (
          <article key={brand.id} id={brandAnchor(brand.name)} className="scroll-mt-4 overflow-hidden crm-card">
            <BrandHead name={brand.name} note={`${countOf(own.length, "un model", "modele")}, ${countOf(parts[brand.id] ?? 0, "o piesă", "piese")}`} />
            <ul className="crm-parts crm-quiet border-t-0 text-sm">
              {own.map((model) => {
                const count = parts[model.id] ?? 0;
                return (
                  <NameRow
                    key={model.id}
                    thumb={<ModelThumb brand={brand.name} model={model.name} />}
                    href={count > 0 ? crmCatalogPageHref({ brand: brand.id, model: model.id }) : undefined}
                    name={displayName(model.name)}
                    note={`${countOf(model._count.fitments, "o generație", "generații")}, ${count > 0 ? countOf(count, "o piesă", "piese") : "nicio piesă"}`}
                    actions={
                      canModify ? (
                        <>
                          <ModelDialog brands={options} model={{ id: model.id, name: model.name, brandId: model.brandId }} triggerKind="row" triggerLabel="Editează" />
                          <AdminDeleteButton action={deleteModelAction} id={model.id} confirmLabel={`modelul „${brand.name} ${model.name}”`} />
                        </>
                      ) : null
                    }
                  />
                );
              })}
            </ul>
          </article>
        );
      })}
    </section>
  );
}
