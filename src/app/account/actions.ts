"use server";

import { auth } from "@/lib/auth/server";
import { requireCurrentAppUser } from "@/lib/auth/access";
import { clearTrustedDevices } from "@/lib/auth/two-factor/reset";
import { clearEnrollmentGrant } from "@/lib/auth/two-factor/enrollment-grant";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";
import { validatePasswordChange } from "@/app/auth/form-state";

export type PasswordChangeState = { ok: boolean; message: string };

export async function changeOwnPasswordAction(
  _state: PasswordChangeState,
  formData: FormData,
): Promise<PasswordChangeState> {
  try {
    const current = await requireCurrentAppUser();
    const currentPassword = String(formData.get("currentPassword") ?? "");
    const newPassword = String(formData.get("newPassword") ?? "");
    const confirmPassword = String(formData.get("confirmPassword") ?? "");
    const validationError = validatePasswordChange(
      currentPassword,
      newPassword,
      confirmPassword,
    );
    if (validationError) return { ok: false, message: validationError };

    await prisma.$transaction(async (tx) => {
      await clearEnrollmentGrant(tx, current.id);
      await clearTrustedDevices(tx, current.id);
    });
    const result = await auth.changePassword({
      currentPassword,
      newPassword,
      revokeOtherSessions: true,
    });
    if (result.error) {
      return { ok: false, message: "Parola actuală nu este corectă." };
    }
    await logAudit(prisma, current, {
      action: "UPDATE",
      entity: "AppUser",
      entityId: current.id,
      summary: `Parolă schimbată din contul propriu (${current.username ?? current.email ?? current.id})`,
    });
    return { ok: true, message: "Parola a fost schimbată." };
  } catch {
    return { ok: false, message: "Parola nu a putut fi schimbată." };
  }
}
