import { Suspense } from "react";
import { AdminDeleteButton, BrandDialog } from "@/app/admin/admin-dialogs";
import { deleteBrandAction } from "@/app/admin/actions";
import { brandLabel, brandLogoSrc } from "@/app/components/brand-logo";
import { getCatalogAdminData, type CatalogAdminData } from "@/lib/admin/queries";
import { crmCatalogPageHref } from "@/lib/crm/urls";
import { canWriteCatalog } from "@/lib/roles";
import { brandCut } from "@/lib/vitrina/images";
import { slugify } from "@/lib/vitrina/slug";
import { CrmHeader } from "../_components/section-header";
import { requireCrmSection } from "../_components/guard";
import { NameRow, topShares } from "../_components/nomenclature";
import { ShareBlocks } from "../_components/share-blocks";
import { BandFigure, EmptyState, PartThumb, WorkspaceSkeleton } from "../_components/ui";
import { countOf } from "../_components/format";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function BrandsPage() {
  const appUser = await requireCrmSection("branduri");
  const canModify = canWriteCatalog(appUser.role);
  const dataPromise = getCatalogAdminData("branduri");

  return (
    <>
      <CrmHeader
        section="branduri"
        role={appUser.role}
        hero={
          <Suspense fallback={<div aria-hidden="true" className="skeleton-pulse mt-4 h-36 rounded-[0.375rem] bg-(--c-surface)" />}>
            <BrandsBand dataPromise={dataPromise} />
          </Suspense>
        }
      >
        {canModify ? <BrandDialog triggerLabel="Adaugă brand" /> : null}
      </CrmHeader>
      <Suspense fallback={<WorkspaceSkeleton rows={8} />}>
        <Loader dataPromise={dataPromise} canModify={canModify} />
      </Suspense>
    </>
  );
}

const partsOf = (count: number) => countOf(count, "o piesă", "piese");

/** Pe ce mărci stă catalogul: fiecare bloc e lat cât piesele ei. */
async function BrandsBand({ dataPromise }: { dataPromise: Promise<CatalogAdminData> }) {
  const { brands, parts } = await dataPromise;
  const models = brands.reduce((sum, brand) => sum + brand._count.models, 0);
  return (
    <div className="mt-4">
      <BandFigure
        label="Avem piese pentru"
        value={countOf(brands.filter((brand) => parts[brand.id]).length, "o marcă", "mărci")}
        note={countOf(models, "un model", "modele")}
      />
      <ShareBlocks
        label="Piese pe mărci"
        blocks={topShares(
          brands.map((brand) => ({
            key: brand.id,
            name: brandLabel(brand.name),
            value: partsOf(parts[brand.id] ?? 0),
            amount: parts[brand.id] ?? 0,
            href: crmCatalogPageHref({ brand: brand.id }),
          })),
          8,
          (count) => `Alte ${countOf(count, "o marcă", "mărci")}`,
          partsOf,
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
  const { brands, parts } = await dataPromise;
  const most = Math.max(1, ...brands.map((brand) => parts[brand.id] ?? 0));

  return (
    <section className="motion-page p-4 lg:px-6">
      <div className="overflow-hidden crm-card">
        {brands.length === 0 ? (
          <EmptyState title="Nicio marcă" part="p14932-1">
            Mărcile pornesc arborele din Produse: marcă, model, generație. Adaugă întâi marca, apoi modelele ei.
          </EmptyState>
        ) : (
          <ul className="crm-parts crm-quiet border-t-0 text-sm">
            {brands.map((brand) => {
              const count = parts[brand.id] ?? 0;
              return (
                <NameRow
                  key={brand.id}
                  thumb={<PartThumb src={brandLogoSrc(brand.name) ?? brandCut(slugify(brand.name))?.src ?? null} />}
                  href={count > 0 ? crmCatalogPageHref({ brand: brand.id }) : undefined}
                  name={brandLabel(brand.name)}
                  note={`${countOf(brand._count.models, "un model", "modele")}, ${count > 0 ? partsOf(count) : "nicio piesă încă"}`}
                  share={count / most}
                  actions={
                    canModify ? (
                      <>
                        <BrandDialog entity={{ id: brand.id, name: brand.name }} triggerKind="row" triggerLabel="Editează" />
                        <AdminDeleteButton action={deleteBrandAction} id={brand.id} confirmLabel={`brandul „${brand.name}”`} />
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
