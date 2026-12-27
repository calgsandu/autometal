import { Suspense } from "react";
import { AdminDeleteButton, TypeDialog } from "@/app/admin/admin-dialogs";
import { deleteTypeAction } from "@/app/admin/actions";
import { getCatalogAdminData, type CatalogAdminData } from "@/lib/admin/queries";
import { crmCatalogPageHref } from "@/lib/crm/urls";
import { canWriteCatalog } from "@/lib/roles";
import { photosFirst } from "@/lib/vitrina/images";
import { getPhotoOf } from "@/lib/vitrina/photos";
import { CrmHeader } from "../_components/section-header";
import { requireCrmSection } from "../_components/guard";
import { NameRow, topShares } from "../_components/nomenclature";
import { ShareBlocks } from "../_components/share-blocks";
import { BandFigure, EmptyState, PartThumb, WorkspaceSkeleton } from "../_components/ui";
import { countOf, formatNumber } from "../_components/format";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function TypesPage() {
  const appUser = await requireCrmSection("tipuri");
  const canModify = canWriteCatalog(appUser.role);
  const dataPromise = getCatalogAdminData("tipuri");

  return (
    <>
      <CrmHeader
        section="tipuri"
        role={appUser.role}
        hero={
          <Suspense fallback={<div aria-hidden="true" className="skeleton-pulse mt-4 h-36 rounded-[0.375rem] bg-(--c-surface)" />}>
            <TypesBand dataPromise={dataPromise} />
          </Suspense>
        }
      >
        {canModify ? <TypeDialog triggerLabel="Adaugă tip" /> : null}
      </CrmHeader>
      <Suspense fallback={<WorkspaceSkeleton rows={8} />}>
        <Loader dataPromise={dataPromise} canModify={canModify} />
      </Suspense>
    </>
  );
}

/** Ce vindem, de fapt: fiecare fel de piesă, lat cât e din catalog. */
async function TypesBand({ dataPromise }: { dataPromise: Promise<CatalogAdminData> }) {
  const { types } = await dataPromise;
  return (
    <div className="mt-4">
      <BandFigure
        label="Feluri de piese în catalog"
        value={countOf(types.length, "un tip", "tipuri")}
        note={countOf(types.reduce((sum, type) => sum + type._count.products, 0), "o piesă", "piese")}
      />
      <ShareBlocks
        label="Piese pe tipuri"
        blocks={topShares(
          types.map((type) => ({
            key: type.id,
            name: type.name,
            value: formatNumber(type._count.products),
            amount: type._count.products,
            href: crmCatalogPageHref({ type: type.id }),
          })),
          8,
          (count) => `Alte ${countOf(count, "un tip", "tipuri")}`,
          formatNumber,
        )}
      />
    </div>
  );
}

async function Loader({
  dataPromise,
  canModify,
}: {
  dataPromise: Promise<CatalogAdminData>;
  canModify: boolean;
}) {
  const [{ types }, photoOf] = await Promise.all([dataPromise, getPhotoOf()]);
  const most = Math.max(1, ...types.map((type) => type._count.products));
  const photo = (part: { id: string; externalCode: string | null }) => photoOf({ id: part.id, code: part.externalCode });

  return (
    <section className="motion-page p-4 lg:px-6">
      <div className="overflow-hidden crm-card">
        {types.length === 0 ? (
          <EmptyState title="Niciun tip" part="p14942-1">
            Prag, aripă, arcă, far: tipul spune ce e piesa și o pune la locul ei pe site. Adaugă-l cu numele în rusă, ca să apară în ambele limbi.
          </EmptyState>
        ) : (
          <ul className="crm-parts crm-quiet border-t-0 text-sm">
            {types.toSorted((a, b) => b._count.products - a._count.products).map((type) => {
              const [example] = type.products.toSorted(photosFirst(photo));
              const count = type._count.products;
              return (
                <NameRow
                  key={type.id}
                  thumb={<PartThumb src={example ? photo(example) : null} />}
                  href={count > 0 ? crmCatalogPageHref({ type: type.id }) : undefined}
                  name={type.name}
                  note={
                    <>
                      {count > 0 ? countOf(count, "o piesă", "piese") : "nicio piesă"}
                      {type.nameRu ? `, ${type.nameRu}` : <span className="font-medium text-(--c-amber)">, lipsește numele în rusă</span>}
                    </>
                  }
                  share={count / most}
                  actions={
                    canModify ? (
                      <>
                        <TypeDialog entity={{ id: type.id, name: type.name, nameRu: type.nameRu }} triggerKind="row" triggerLabel="Editează" />
                        <AdminDeleteButton action={deleteTypeAction} id={type.id} confirmLabel={`tipul „${type.name}”`} />
                      </>
                    ) : null
                  }
                />
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
