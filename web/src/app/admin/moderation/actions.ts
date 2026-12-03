"use server";

import { z } from "zod";
import { setAccountStatus } from "@/lib/admin/account-status";
import { lockTarget, parseAdminForm, recordEvent, rejectAdminChange, runAdminMutation, type AdminResult } from "@/lib/admin/mutations";
import { reason, userId } from "@/lib/admin/validators";

const schema = z.object({
  userId, reason, action: z.enum(["warning", "restricted", "suspended", "active"]),
  expiresAt: z.union([z.literal(""), z.iso.datetime({ local: true })]).default(""),
});

export async function moderateUser(_state: AdminResult | null, form: FormData) {
  return runAdminMutation("/admin/moderation", async (tx, actor) => {
    const input = parseAdminForm(schema, form);
    const target = await lockTarget(tx, input.userId);
    if (target.accountStatus === "deleted") rejectAdminChange("This account has been deleted.");
    if (actor === target.userId) rejectAdminChange("Choose another user to moderate.");
    const expiresAt = input.expiresAt && input.action !== "active" ? new Date(input.expiresAt + "+05:30") : undefined;
    if (expiresAt && (!Number.isFinite(expiresAt.getTime()) || expiresAt <= new Date())) rejectAdminChange("Enter a future expiration time.");
    if (input.action === "warning") {
      await recordEvent(tx, actor, "warning", input.reason, input.userId, expiresAt);
      return "Warning recorded.";
    }
    await setAccountStatus(tx, actor, target, input.action, input.reason, expiresAt);
    return input.action === "active" ? "Account access restored. The original event remains in the log." : "Moderation action recorded.";
  }, ["/settings/profile", "/chat", "/ai", "/u/[handle]"]);
}
