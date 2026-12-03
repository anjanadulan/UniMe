"use server";

import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { studentVerifications, userProfiles } from "@/db/schema";
import { lockTarget, parseAdminForm, recordEvent, rejectAdminChange, runAdminMutation, type AdminResult } from "@/lib/admin/mutations";
import { deletePrivateProof } from "@/lib/admin/proof";
import { changeVerification } from "@/lib/admin/verification";
import { reason, userId, uuid } from "@/lib/admin/validators";

const path = "/admin/verifications";
const invalidate = ["/settings/profile", "/chat", "/ai", "/u/[handle]"];

const reviewSchema = z.object({
  verificationId: uuid,
  decision: z.enum(["approve", "reject"]),
  reason: z.string().trim().max(240).default(""),
}).refine((data) => data.decision === "approve" || data.reason.length >= 3, {
  message: "Select or enter a rejection reason so the student knows what to fix.", path: ["reason"],
});

export async function reviewVerificationAction(form: FormData) {
  const result = await runAdminMutation(path, async (tx, actor) => {
    const input = parseAdminForm(reviewSchema, form);
    const [target] = await tx.select({ userId: studentVerifications.userId }).from(studentVerifications)
      .where(eq(studentVerifications.id, input.verificationId)).limit(1);
    if (!target) rejectAdminChange("Verification request not found.");
    const profile = await lockTarget(tx, target.userId);
    if (actor === target.userId) rejectAdminChange("Another admin must review your verification.");
    const [verification] = await tx.select().from(studentVerifications)
      .where(eq(studentVerifications.id, input.verificationId)).for("update");
    if (!verification || verification.status !== "pending") rejectAdminChange("This request has already been reviewed.");
    if (input.decision === "approve" && profile.accountStatus === "deleted") rejectAdminChange("This account has been deleted.");

    const approved = input.decision === "approve";
    const now = new Date();
    await tx.update(studentVerifications).set({
      status: approved ? "approved" : "rejected", reviewedBy: actor, reviewedAt: now,
      rejectionReason: approved ? null : input.reason, proofObjectKey: null,
    }).where(eq(studentVerifications.id, verification.id));
    const [existingApproval] = approved ? [] : await tx.select({ id: studentVerifications.id }).from(studentVerifications).where(and(
      eq(studentVerifications.userId, profile.userId), eq(studentVerifications.status, "approved"),
      ne(studentVerifications.id, verification.id),
    )).limit(1);
    if (!existingApproval) {
      await tx.update(userProfiles).set({
        verificationStatus: approved ? "verified" : "unverified", verifiedAt: approved ? now : null, updatedAt: now,
        ...(approved ? { universityId: verification.universityId, customUniversityName: verification.customUniversityName } : {}),
      }).where(eq(userProfiles.userId, profile.userId));
    }
    await recordEvent(tx, actor, approved ? "verification_approved" : "verification_rejected", input.reason || "Student ID approved.", profile.userId);
    // PDPA data minimization: remove the private image before committing the decision.
    await deletePrivateProof(verification.proofObjectKey);
    return approved ? "Student verified and ID proof removed." : "Request rejected and ID proof removed.";
  }, invalidate);
  return { ...result, ...(result.ok ? {} : { error: result.message }) };
}

const historySchema = z.discriminatedUnion("operation", [
  z.object({ operation: z.literal("delete"), id: uuid }),
  z.object({ operation: z.enum(["vouch", "revoke"]), userId, reason }),
]);

export async function manageVerification(_state: AdminResult | null, form: FormData) {
  return runAdminMutation(path, async (tx, actor) => {
    const input = parseAdminForm(historySchema, form);
    if (input.operation !== "delete") return changeVerification(tx, actor, input.userId, input.operation, input.reason);
    const [record] = await tx.select().from(studentVerifications).where(eq(studentVerifications.id, input.id)).for("update");
    if (!record || !["expired", "rejected"].includes(record.status)) rejectAdminChange("Only rejected or expired records can be removed.");
    await tx.delete(studentVerifications).where(eq(studentVerifications.id, input.id));
    await recordEvent(tx, actor, "verification_deleted", `Removed ${record.status} verification ${record.id}.`, record.userId);
    await deletePrivateProof(record.proofObjectKey);
    return "Verification record and private proof removed.";
  }, invalidate);
}
