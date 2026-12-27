import { Suspense } from "react";
import Link from "next/link";
import { vehicleLabel } from "@/lib/catalog/vehicle-label";
import { getReorderList, REORDER_DAYS, type ReorderGroup } from "@/lib/operations/reorder";
import { telHref } from "@/lib/phone";
import { getPhotoOf } from "@/lib/vitrina/photos";
import { CopyMessage } from "../_components/copy-message";
import { CrmHeader } from "../_components/section-header";
import { requireCrmSection } from "../_components/guard";
import { PartsSheet } from "../_components/parts-sheet";
import { ShareBlocks } from "../_components/share-blocks";
import { BandFigure, BandStats, EmptyState, WorkspaceSkeleton } from "../_components/ui";
import { countOf, formatNumber } from "../_components/format";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function ReorderPage() {
  const appUser = await requireCrmSection("de-comandat");
  const groupsPromise = getReorderList();

  return (
    <>
      <CrmHeader
        section="de-comandat"
        role={appUser.role}
        shelves
        hero={
          <Suspense fallback={<div aria-hidden="true" className="skeleton-pulse mt-4 h-36 rounded-[0.375rem] bg-(--c-surface)" />}>
            <ReorderBand groupsPromise={groupsPromise} />
          </Suspense>
        }
      >
        <Link
          href="/crm/produse?stoc=mic"
          className="button-secondary inline-flex h-9 items-center border border-(--c-line) bg-(--c-surface) px-3.5 text-sm font-medium text-(--c-ink) hover:bg-(--c-surface-2)"
        >
          Toate pe terminate
        </Link>
      </CrmHeader>
      <Suspense fallback={<WorkspaceSkeleton rows={6} />}>
        <Groups groupsPromise={groupsPromise} />
      </Suspense>
    </>
  );
}

const NO_SUPPLIER = "Fără furnizor cunoscut";
const groupId = (group: ReorderGroup) => `furnizor-${group.supplier?.id ?? "necunoscut"}`;

/** Câte piese se termină și de la cine se comandă; un furnizor apăsat duce la foaia lui. */
async function ReorderBand({ groupsPromise }: { groupsPromise: Promise<ReorderGroup[]> }) {
  const groups = await groupsPromise;
  const items = groups.flatMap((group) => group.items);
  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <BandFigure
          label={`Vândute în ultimele ${REORDER_DAYS} de zile și ajunse la prag`}
          value={items.length > 0 ? countOf(items.length, "1 piesă", "piese") : "Nicio piesă"}
        />
        {items.length > 0 ? (
          <BandStats
            stats={[
              { label: "Deja epuizate", value: formatNumber(items.filter((item) => item.stock <= 0).length) },
              { label: "Bucăți de comandat", value: formatNumber(items.reduce((sum, item) => sum + item.sold, 0)) },
            ]}
          />
        ) : null}
      </div>
      <ShareBlocks
        label="De la cine se comandă"
        blocks={groups.map((group) => ({
          key: groupId(group),
          name: group.supplier?.name ?? NO_SUPPLIER,
          value: countOf(group.items.length, "1 piesă", "piese"),
          amount: group.items.length,
          href: `#${groupId(group)}`,
        }))}
      />
    </div>
  );
}

async function Groups({ groupsPromise }: { groupsPromise: Promise<ReorderGroup[]> }) {
  const [groups, photoOf] = await Promise.all([groupsPromise, getPhotoOf()]);

  return (
    <section className="motion-page grid grid-cols-1 gap-3 p-4 lg:px-6">
      {groups.length === 0 ? (
        <div className="crm-card">
          <EmptyState title="Nimic de comandat" part="p45123-1">
            Piesele care s-au vândut și au ajuns la pragul de stoc apar aici singure, împărțite după furnizorul de la care le-ai luat ultima dată.
          </EmptyState>
        </div>
      ) : null}
      {groups.map((group) => {
        const tel = telHref(group.supplier?.phone);
        return (
          <PartsSheet
            key={groupId(group)}
            id={groupId(group)}
            title={group.supplier?.name ?? NO_SUPPLIER}
            subtitle={
              !group.supplier ? (
                "Alege furnizorul la următoarea recepție a pieselor de aici și se vor grupa singure."
              ) : tel ? (
                <a href={tel} className="tabular-nums underline-offset-4 hover:underline">{group.supplier.phone}</a>
              ) : null
            }
            amount={countOf(group.items.reduce((sum, item) => sum + item.sold, 0), "1 bucată", "bucăți")}
            hint={countOf(group.items.length, "1 piesă", "piese")}
            actions={<CopyMessage label="Copiază comanda" text={orderText(group)} phone={group.supplier?.phone ?? null} />}
            photoOf={photoOf}
            parts={group.items.map((item) => ({
              key: item.id,
              product: item,
              note: item.stock <= 0 ? <span className="font-semibold text-(--c-red)">epuizată</span> : `pe stoc ${item.stock}`,
              side: <span className="shrink-0 whitespace-nowrap text-base font-semibold tabular-nums">{formatNumber(item.sold)} buc.</span>,
            }))}
          />
        );
      })}
    </section>
  );
}

/** Comanda ca mesaj, gata de lipit în Viber/email la furnizor. */
function orderText(group: ReorderGroup) {
  const lines = group.items.map((item, index) => {
    const vehicle = vehicleLabel(item.fitment);
    return `${index + 1}. ${item.externalCode ? `${item.externalCode} ` : ""}${item.description}${vehicle ? ` (${vehicle})` : ""}: ${item.sold} buc.`;
  });
  return ["Bună ziua! Aș dori să comand:", ...lines, "Mulțumesc, Autometal"].join("\n");
}
