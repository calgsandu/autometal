import { Suspense } from "react";
import { PaymentAccountDialog } from "@/app/payment-accounts/payment-account-dialog";
import { PaymentAccountsWorkspace } from "@/app/payment-accounts/payment-accounts-workspace";
import { getPaymentAccountsData } from "@/lib/payment-accounts/queries";
import { paymentAccountStage } from "@/lib/payment-accounts/status";
import { daysUntil, formatDateInputValue } from "@/lib/operations/date-input";
import { canWriteCatalog } from "@/lib/roles";
import { getPhotoOf } from "@/lib/vitrina/photos";
import { CrmHeader } from "../_components/section-header";
import { requireCrmSection } from "../_components/guard";
import { countOf, formatMoney, formatNumber } from "../_components/format";
import { ShareBlocks } from "../_components/share-blocks";
import { BandFigure, BandStats, ButtonSkeleton, WorkspaceSkeleton } from "../_components/ui";

type PaymentAccountsData = Awaited<ReturnType<typeof getPaymentAccountsData>>;

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function PaymentAccountsPage() {
  const appUser = await requireCrmSection("conturi-plata");
  const canModify = canWriteCatalog(appUser.role);
  const dataPromise = getPaymentAccountsData();

  return (
    <>
      <CrmHeader
        section="conturi-plata"
        role={appUser.role}
        hero={
          <Suspense fallback={<div aria-hidden="true" className="skeleton-pulse mt-4 h-36 rounded-[0.375rem] bg-(--c-surface)" />}>
            <ProformaBand dataPromise={dataPromise} />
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
  dataPromise: Promise<PaymentAccountsData>;
  canModify: boolean;
}) {
  const data = await dataPromise;
  return (
    <PaymentAccountDialog
      customers={data.customers}
      warehouses={data.warehouses}
      canCreateCustomer={canModify}
    />
  );
}

/** Banii care trebuie să vină pe proforme: suma mare, apoi cât e restant și cât vine la termen. */
async function ProformaBand({ dataPromise }: { dataPromise: Promise<PaymentAccountsData> }) {
  const { accounts } = await dataPromise;
  const live = accounts.filter((account) => !account.cancelledAt);
  const unpaid = live.filter((account) => !account.paidAt);
  const late = unpaid.filter((account) => paymentAccountStage(account) === "restante");
  const soon = unpaid.filter((account) => !late.includes(account) && account.dueDate && daysUntil(account.dueDate) <= 7);
  const later = unpaid.filter((account) => !late.includes(account) && !soon.includes(account));
  const month = formatDateInputValue().slice(0, 7);
  const paidNow = live.filter((account) => account.paidAt && formatDateInputValue(account.paidAt).startsWith(month));
  const toHand = live.filter((account) => paymentAccountStage(account) === "de-predat");
  const sum = (rows: typeof live) => rows.reduce((total, account) => total + Number(account.totalGross), 0);
  const count = (rows: typeof live) => countOf(rows.length, "o proformă", "proforme");

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <BandFigure
          label="De încasat pe proforme"
          value={`${formatMoney(sum(unpaid))} lei`}
          note={unpaid.length > 0 ? count(unpaid) : "toate sunt achitate"}
        />
        <BandStats
          stats={[
            { label: "Achitat luna asta", value: `${formatMoney(sum(paidNow))} lei`, hint: count(paidNow) },
            { label: "Achitate, de predat", value: formatNumber(toHand.length), hint: toHand.length > 0 ? `${formatMoney(sum(toHand))} lei` : undefined },
            { label: "Emise", value: formatNumber(live.length) },
          ]}
        />
      </div>
      <ShareBlocks
        label="Când trebuie să vină banii"
        blocks={[
          { key: "restante", tone: "red" as const, rows: late, name: "Restante" },
          { key: "curand", tone: "yellow" as const, rows: soon, name: "În 7 zile" },
          { key: "apoi", tone: "blue" as const, rows: later, name: "Mai târziu" },
        ].map(({ key, tone, rows, name }) => ({
          key,
          tone,
          name: `${name}, ${count(rows)}`,
          value: `${formatMoney(sum(rows))} lei`,
          amount: sum(rows),
        }))}
      />
    </div>
  );
}

async function Loader({
  dataPromise,
  canModify,
}: {
  dataPromise: Promise<PaymentAccountsData>;
  canModify: boolean;
}) {
  const [data, photoOf] = await Promise.all([dataPromise, getPhotoOf()]);
  const photos = Object.fromEntries(
    data.accounts.flatMap((account) =>
      account.lines.map((line) => [line.id, photoOf({ id: line.productId ?? undefined, code: line.productCode })]),
    ),
  );
  return <PaymentAccountsWorkspace canSubmitEFactura={canModify} data={data} photos={photos} />;
}
