import { eq } from "drizzle-orm";
import { session, userProfiles } from "@/db/schema";
import { protectAdmin, recordEvent, rejectAdminChange, type AdminTransaction } from "./mutations";

export async function setAccountStatus(
  tx: AdminTransaction, actor: string, target: typeof userProfiles.$inferSelect,
  status: "active" | "restricted" | "suspended" | "deleted", reason: string, expiresAt?: Date,
) {
  if (target.accountStatus === "deleted") rejectAdminChange("This account has been deleted.");
  if (target.accountStatus === status) rejectAdminChange("This account already has that status.");
  if (status !== "active") await protectAdmin(tx, actor, target);
  const now = new Date();
  await tx.update(userProfiles).set({
    accountStatus: status, statusReason: status === "active" ? null : reason,
    deletedAt: status === "deleted" ? now : null, updatedAt: now,
  }).where(eq(userProfiles.userId, target.userId));
  if (status === "deleted" || status === "suspended") {
    await tx.delete(session).where(eq(session.userId, target.userId));
  }
  await recordEvent(tx, actor, `account_${status}`, reason, target.userId, expiresAt);
}
