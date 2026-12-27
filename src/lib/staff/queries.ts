import { prisma } from "@/lib/prisma";

const ROLE_ORDER = { ADMIN: 0, DIRECTOR: 1, ANGAJAT: 2 } as const;

/** All application users with their roles, ADMIN first then by name/email. */
export async function getStaffData() {
  const [records, edits, requests] = await Promise.all([
    prisma.appUser.findMany({
      include: {
        twoFactorCredential: {
          select: { status: true },
        },
        twoFactorEnrollmentGrant: {
          select: { expiresAt: true },
        },
      },
    }),
    prisma.auditLog.groupBy({ by: ["userId"], _max: { createdAt: true } }),
    // Vânzările unui angajat intră întâi aici, la aprobare; în jurnal apar pe numele celui care aprobă.
    prisma.pendingOperation.groupBy({ by: ["requestedById"], _max: { createdAt: true } }),
  ]);
  const lastWork = new Map<string | null, Date>();
  for (const [id, at] of [
    ...edits.map((row) => [row.userId, row._max.createdAt] as const),
    ...requests.map((row) => [row.requestedById, row._max.createdAt] as const),
  ]) {
    if (at && at > (lastWork.get(id) ?? 0)) lastWork.set(id, at);
  }
  const now = new Date();
  const users = records.map(
    ({ twoFactorCredential, twoFactorEnrollmentGrant, ...user }) => ({
      ...user,
      /** Ultima schimbare făcută de el în CRM. */
      lastWorkAt: lastWork.get(user.id) ?? null,
      twoFactorStatus:
        twoFactorCredential?.status === "ACTIVE"
          ? ("ACTIVE" as const)
          : twoFactorCredential?.status === "PENDING"
            ? ("PENDING" as const)
            : twoFactorEnrollmentGrant?.expiresAt
                && twoFactorEnrollmentGrant.expiresAt > now
              ? ("CODE_ISSUED" as const)
              : ("NOT_CONFIGURED" as const),
      twoFactorActivationExpiresAt: twoFactorEnrollmentGrant?.expiresAt ?? null,
    }),
  );

  users.sort((a, b) => {
    if (a.active !== b.active) return a.active ? -1 : 1;
    const byRole = ROLE_ORDER[a.role] - ROLE_ORDER[b.role];
    if (byRole !== 0) return byRole;
    return (a.name ?? a.username ?? "").localeCompare(b.name ?? b.username ?? "");
  });

  return { users };
}

export type StaffData = Awaited<ReturnType<typeof getStaffData>>;
export type StaffRow = StaffData["users"][number];
