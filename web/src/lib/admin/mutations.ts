import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { userModerationEvents, userProfiles } from "@/db/schema";
import { lockAdminWrites, withTransaction, type DatabaseTransaction } from "@/db/transaction";
import { requireAdminContext } from "@/lib/auth/admin";
import { hasOtherActiveAdmin } from "./roles";

export type AdminResult = { ok: boolean; message: string };
export type AdminTransaction = DatabaseTransaction;

class AdminInputError extends Error {}

export function rejectAdminChange(message: string): never {
  throw new AdminInputError(message);
}

export function parseAdminForm<T extends z.ZodType>(schema: T, form: FormData): z.output<T> {
  const result = schema.safeParse(Object.fromEntries(form));
  if (!result.success) rejectAdminChange(result.error.issues[0]?.message ?? "Check the form fields.");
  return result.data;
}

export async function recordEvent(tx: AdminTransaction, actor: string, action: string, reason: string, target = actor, expiresAt?: Date) {
  await tx.insert(userModerationEvents).values({ actorUserId: actor, targetUserId: target, action, reason, expiresAt });
}

export async function runAdminMutation(
  path: string,
  work: (tx: AdminTransaction, actor: string) => Promise<string>,
  invalidate: string[] = [],
): Promise<AdminResult> {
  const { user } = await requireAdminContext(path);
  try {
    const message = await withTransaction(async (tx) => {
      // Serialize dashboard writes that change roles, status, audit records, or evidence.
      await lockAdminWrites(tx);
      const [actor] = await tx.select({ id: userProfiles.userId }).from(userProfiles).where(and(
        eq(userProfiles.userId, user.id), eq(userProfiles.role, "admin"), eq(userProfiles.accountStatus, "active"),
      )).for("update");
      if (!actor) rejectAdminChange("Your admin access has changed. Reload the page.");
      return work(tx, actor.id);
    });
    revalidatePath("/admin", "layout");
    for (const route of invalidate) revalidatePath(route, "page");
    return { ok: true, message };
  } catch (error) {
    if (error instanceof AdminInputError) return { ok: false, message: error.message };
    const cause = error instanceof Error && error.cause ? error.cause : error;
    const code = cause && typeof cause === "object" && "code" in cause ? cause.code : null;
    if (code === "23505") return { ok: false, message: "That value is already in use. Verify the record and retry." };
    if (code === "23503" || code === "23514") return { ok: false, message: "Related records prevent this change." };
    console.error("Dashboard mutation failed", path, code ?? (error instanceof Error ? error.name : "Unknown error"));
    return { ok: false, message: "Could not save the change. Refresh and retry." };
  }
}

export async function lockTarget(tx: AdminTransaction, targetId: string) {
  const [target] = await tx.select().from(userProfiles).where(eq(userProfiles.userId, targetId)).for("update");
  if (!target) rejectAdminChange("User not found.");
  return target;
}

export async function protectAdmin(tx: AdminTransaction, actor: string, target: typeof userProfiles.$inferSelect) {
  if (actor === target.userId) rejectAdminChange("You cannot change your own role or make your own account unavailable.");
  if (target.role === "admin" && target.accountStatus === "active") {
    if (!(await hasOtherActiveAdmin(tx, target.userId))) rejectAdminChange("At least one active admin must remain.");
  }
}
