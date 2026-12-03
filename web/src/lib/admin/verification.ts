import { and, eq, inArray } from "drizzle-orm";
import { studentVerifications, userProfiles } from "@/db/schema";
import { lockTarget, recordEvent, rejectAdminChange, type AdminTransaction } from "./mutations";
import { deletePrivateProof } from "./proof";

export async function changeVerification(tx: AdminTransaction, actor: string, targetId: string, decision: "vouch" | "revoke", reason: string) {
  if (targetId === actor) rejectAdminChange("Another admin must change your verification.");
  const target = await lockTarget(tx, targetId);
  if (target.accountStatus === "deleted") rejectAdminChange("This account has been deleted.");
  if (decision === "vouch" && target.verificationStatus === "verified") rejectAdminChange("This student is already verified.");
  if (decision === "revoke" && target.verificationStatus !== "verified") rejectAdminChange("This student is already unverified.");
  if (decision === "vouch" && !target.universityId && !target.customUniversityName) rejectAdminChange("Set the student's university before vouching.");
  const running = and(eq(studentVerifications.userId, targetId), inArray(studentVerifications.status, ["approved", "pending"]));
  const proofs = await tx.select({ proof: studentVerifications.proofObjectKey }).from(studentVerifications).where(running).for("update");
  for (const { proof } of proofs) await deletePrivateProof(proof);
  const now = new Date();
  await tx.update(studentVerifications).set({ status: "expired", expiresAt: now, proofObjectKey: null }).where(running);
  if (decision === "vouch") {
    await tx.insert(studentVerifications).values({
      userId: targetId, universityId: target.universityId, customUniversityName: target.customUniversityName,
      method: "moderator_vouch", status: "approved", reviewedBy: actor, reviewedAt: now,
    });
  }
  await tx.update(userProfiles).set({
    verificationStatus: decision === "vouch" ? "verified" : "unverified",
    verifiedAt: decision === "vouch" ? now : null, updatedAt: now,
  }).where(eq(userProfiles.userId, targetId));
  await recordEvent(tx, actor, decision === "vouch" ? "verification_vouched" : "verification_revoked", reason, targetId);
  return decision === "vouch" ? "Student verified." : "Verification revoked.";
}
