import { Suspense } from "react";
import { RoleForm } from "@/app/staff/role-form";
import { RowMenu } from "@/app/components/row-menu";
import {
  CreateStaffDialog,
  IssueTwoFactorActivationDialog,
  ResetPasswordDialog,
  ResetTwoFactorDialog,
  StaffActiveButton,
} from "@/app/staff/staff-dialogs";
import { ROLE_LABELS } from "@/lib/roles";
import { getStaffData, type StaffData, type StaffRow } from "@/lib/staff/queries";
import { CrmHeader } from "../_components/section-header";
import { requireCrmSection } from "../_components/guard";
import {
  BandFigure,
  BandParts,
  StatusBadge,
  TableCell,
  TableHead,
  WorkspaceSkeleton,
  type BandPart,
} from "../_components/ui";
import { countOf, formatDate } from "../_components/format";
import type { AppRole } from "@/generated/prisma/enums";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Ce poate face fiecare rol, după regulile din `lib/roles.ts`. */
const ROLES: { role: AppRole; can: string }[] = [
  { role: "ADMIN", can: "Vede și schimbă tot, inclusiv conturile de pe pagina asta." },
  { role: "DIRECTOR", can: "Vede și schimbă tot, în afară de conturile personalului." },
  { role: "ANGAJAT", can: "Lucrează în Azi, Produse, Vânzări, Comenzi și Proforme. Vânzările lui așteaptă aprobare." },
];

const TWO_FACTOR = {
  ACTIVE: { badge: "green", label: "Activ", part: "2FA activ", tone: "green" },
  PENDING: { badge: "amber", label: "În configurare", part: "2FA în configurare", tone: "yellow" },
  CODE_ISSUED: { badge: "blue", label: "Cod emis", part: "Cod emis", tone: "blue" },
  NOT_CONFIGURED: { badge: "red", label: "Neconfigurat", part: "Fără 2FA", tone: "red" },
} as const satisfies Record<StaffRow["twoFactorStatus"], { badge: string; label: string; part: string; tone: BandPart["tone"] }>;

export default async function StaffPage() {
  const appUser = await requireCrmSection("personal");
  const dataPromise = getStaffData();

  return (
    <>
      <CrmHeader
        section="personal"
        role={appUser.role}
        hero={
          <Suspense fallback={<div aria-hidden="true" className="skeleton-pulse mt-4 h-28 rounded-[0.375rem] bg-(--c-surface)" />}>
            <StaffBand dataPromise={dataPromise} />
          </Suspense>
        }
      >
        <CreateStaffDialog />
      </CrmHeader>
      <Suspense fallback={<WorkspaceSkeleton rows={6} />}>
        <StaffWorkspace dataPromise={dataPromise} currentUserId={appUser.id} />
      </Suspense>
    </>
  );
}

/** Câți oameni intră în CRM și câte dintre conturile lor sunt apărate cu 2FA. */
async function StaffBand({ dataPromise }: { dataPromise: Promise<StaffData> }) {
  const { users } = await dataPromise;
  const active = users.filter((user) => user.active);
  const closed = users.length - active.length;
  return (
    <div className="mt-4">
      <BandFigure
        label="Au acces acum"
        value={countOf(active.length, "un om", "oameni")}
        note={closed > 0 ? countOf(closed, "un cont dezactivat", "conturi dezactivate") : null}
      />
      <BandParts
        label="Protecția conturilor active"
        parts={Object.entries(TWO_FACTOR).map(([status, { part, tone }]) => {
          const count = active.filter((user) => user.twoFactorStatus === status).length;
          return { label: part, tone, amount: count, value: String(count) };
        })}
      />
    </div>
  );
}

async function StaffWorkspace({ dataPromise, currentUserId }: { dataPromise: Promise<StaffData>; currentUserId: string }) {
  const { users } = await dataPromise;
  const groups = [
    ...ROLES.map(({ role, can }) => ({
      key: role,
      name: ROLE_LABELS[role],
      can,
      people: users.filter((user) => user.active && user.role === role),
    })),
    {
      key: "dezactivate",
      name: "Conturi dezactivate",
      can: "Nu se mai pot conecta. Ce au lucrat rămâne în istoric.",
      people: users.filter((user) => !user.active),
    },
  ].filter((group) => group.people.length > 0);

  return (
    <section className="motion-page p-4 lg:px-6">
      <div className="overflow-hidden crm-card">
        {/* Un singur corp de tabel: cine își schimbă rolul doar se mută, iar formularul lui rămâne montat și își arată mesajul. */}
        <table className="crm-table-cards crm-quiet w-full text-left text-sm">
          <thead className="sr-only">
            <tr>
              <TableHead>Nume</TableHead>
              <TableHead>Rol</TableHead>
              <TableHead>2FA</TableHead>
              <TableHead>Ultima activitate</TableHead>
              <TableHead>Acțiuni</TableHead>
            </tr>
          </thead>
          <tbody className="divide-y divide-(--c-line-2)">
            {groups.flatMap((group) => [
              <tr key={group.key} className="crm-table-group bg-(--c-surface-2)">
                <th colSpan={5} scope="colgroup" className="px-4 py-2.5 text-left font-normal max-lg:px-3">
                  <span className="mr-3 text-base font-semibold">{group.name}</span>
                  <span className="text-(--c-muted)">{group.can}</span>
                </th>
              </tr>,
              ...group.people.map((user) => <Person key={user.id} user={user} canManage={user.id !== currentUserId} />),
            ])}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** Propriul cont se vede, dar nu se poate schimba de aici: nimeni nu se scoate singur din CRM. */
function Person({ user, canManage }: { user: StaffRow; canManage: boolean }) {
  const name = user.name ?? user.username ?? "Fără nume";
  const account = user.username ?? name;
  const twoFactor = TWO_FACTOR[user.twoFactorStatus];
  return (
    <tr>
      <TableCell className="cell-doc lg:w-[34%]">
        <span className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className={`grid size-9 shrink-0 place-items-center rounded-[0.25rem] text-sm font-semibold ${
              user.active ? "bg-(--c-accent) text-white" : "bg-(--c-line-2) text-(--c-muted)"
            }`}
          >
            {initialsOf(name)}
          </span>
          <span className="min-w-0">
            <span className={`block font-semibold ${user.active ? "" : "text-(--c-muted)"}`}>{name}</span>
            {user.username ? <span className="block text-xs text-(--c-muted)">intră cu „{user.username}”</span> : null}
          </span>
        </span>
      </TableCell>
      <TableCell className="cell-body">
        {canManage ? (
          <RoleForm userId={user.id} currentRole={user.role} name={name} />
        ) : (
          <span className="text-(--c-muted)">Contul tău. Rolul ți-l poate schimba doar alt administrator.</span>
        )}
      </TableCell>
      <TableCell className="cell-pay">
        {user.active || user.twoFactorStatus !== "NOT_CONFIGURED" ? (
          <span className="flex flex-wrap items-center gap-1.5">
            <span className="text-(--c-muted)">2FA</span>
            <StatusBadge tone={twoFactor.badge}>{twoFactor.label}</StatusBadge>
            {/* Fără 2FA omul nu trece de conectare: codul e pasul care lipsește, deci stă la vedere, nu în meniu. */}
            {user.active && canManage && user.twoFactorStatus !== "ACTIVE" && user.username ? (
              <IssueTwoFactorActivationDialog userId={user.id} username={user.username} />
            ) : null}
          </span>
        ) : null}
      </TableCell>
      <TableCell className="cell-sum whitespace-nowrap text-(--c-muted) max-lg:text-right max-lg:text-xs">
        {user.lastWorkAt ? `A lucrat pe ${formatDate(user.lastWorkAt)}` : "N-a lucrat încă"}
      </TableCell>
      <TableCell align="right" className="cell-acts crm-acts">
        {canManage ? (
          <div className="flex justify-end">
            <RowMenu label={name}>
              <ResetPasswordDialog userId={user.id} username={account} />
              {user.twoFactorStatus === "ACTIVE" && user.username ? (
                <ResetTwoFactorDialog userId={user.id} username={user.username} />
              ) : null}
              <StaffActiveButton userId={user.id} active={user.active} label={account} />
            </RowMenu>
          </div>
        ) : null}
      </TableCell>
    </tr>
  );
}

function initialsOf(name: string) {
  const words = name.split(/\s+/).filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[1][0] : name.slice(0, 2)).toUpperCase();
}
