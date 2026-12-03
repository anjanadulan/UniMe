"use server";

import { del } from "@vercel/blob";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db";
import {
  studentVerifications,
  userModerationEvents,
  userProfiles,
} from "@/db/schema";
import { requireModeratorContext } from "@/lib/auth/admin";

export type ReviewActionResult = {
  ok: boolean;
  error?: string;
  message?: string;
};

const reviewSchema = z
  .object({
    verificationId: z.string().uuid("Invalid verification ID."),
    decision: z.enum(["approve", "reject"]),
    reason: z.string().trim().max(240).optional().default(""),
  })
  .superRefine((data, ctx) => {
    if (data.decision === "reject" && data.reason.length < 3) {
      ctx.addIssue({
        code: "custom",
        path: ["reason"],
        message: "Select or enter a rejection reason so the student knows what to fix.",
      });
    }
  });

export async function reviewVerificationAction(
  formData: FormData
): Promise<ReviewActionResult> {
  const moderator = await requireModeratorContext();

  const parsed = reviewSchema.safeParse({
    verificationId: String(formData.get("verificationId") ?? ""),
    decision: String(formData.get("decision") ?? ""),
    reason: String(formData.get("reason") ?? ""),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid review input.",
    };
  }

  const { verificationId, decision, reason } = parsed.data;
  const db = getDb();

  const [verification] = await db
    .select()
    .from(studentVerifications)
    .where(eq(studentVerifications.id, verificationId))
    .limit(1);

  if (!verification) {
    return { ok: false, error: "Verification request not found." };
  }

  if (verification.status !== "pending") {
    return {
      ok: false,
      error: `This request was already marked '${verification.status}'.`,
    };
  }

  const isApprove = decision === "approve";
  const now = new Date();

  // PDPA data minimization: delete the private ID image immediately upon decision.
  if (verification.proofObjectKey) {
    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      return {
        ok: false,
        error: "BLOB_READ_WRITE_TOKEN is missing; cannot delete private ID proof.",
      };
    }
    try {
      await del(verification.proofObjectKey);
    } catch (err) {
      console.error("Failed to delete verification proof blob:", err);
      return {
        ok: false,
        error: "Could not delete the uploaded ID image from private storage. Retry.",
      };
    }
  }

  const [targetProfile] = await db
    .select({ handle: userProfiles.handle })
    .from(userProfiles)
    .where(eq(userProfiles.userId, verification.userId))
    .limit(1);

  await db
    .update(studentVerifications)
    .set({
      status: isApprove ? "approved" : "rejected",
      reviewedBy: moderator.user.id,
      reviewedAt: now,
      rejectionReason: isApprove ? null : reason,
      proofObjectKey: null,
    })
    .where(eq(studentVerifications.id, verification.id));

  await db
    .update(userProfiles)
    .set({
      verificationStatus: isApprove ? "verified" : "unverified",
      verifiedAt: isApprove ? now : null,
      ...(isApprove && verification.universityId
        ? { universityId: verification.universityId, customUniversityName: null }
        : isApprove && verification.customUniversityName
          ? { customUniversityName: verification.customUniversityName }
          : {}),
    })
    .where(eq(userProfiles.userId, verification.userId));

  await db.insert(userModerationEvents).values({
    targetUserId: verification.userId,
    actorUserId: moderator.user.id,
    action: isApprove ? "verification_approved" : "verification_rejected",
    reason: reason || "Student ID verified by moderator",
  });

  revalidatePath("/admin/verifications");
  revalidatePath("/settings/profile");
  if (targetProfile?.handle) {
    revalidatePath(`/u/${targetProfile.handle}`);
  }

  return {
    ok: true,
    message: isApprove
      ? "Student approved and ID photo permanently deleted."
      : "Request rejected and ID photo permanently deleted.",
  };
}
