"use server";

import { and, eq, isNotNull, ne } from "drizzle-orm";
import { z } from "zod";
import { session, studentVerifications, universities, user, userModerationEvents, userProfiles, userRoleEnum } from "@/db/schema";
import { setAccountStatus } from "@/lib/admin/account-status";
import { lockTarget, parseAdminForm, protectAdmin, recordEvent, rejectAdminChange, runAdminMutation, type AdminResult } from "@/lib/admin/mutations";
import { deletePrivateProof } from "@/lib/admin/proof";
import { reason, userId, uuid } from "@/lib/admin/validators";
import { changeVerification } from "@/lib/admin/verification";
import {
  degreeProgramSchema,
  facultySchema,
  handleSchema,
  intakeYearSchema,
  isRequiredProfileComplete,
} from "@/lib/validators/profile";

const target = z.object({ userId });
const profileEdit = target.extend({
  displayName: z.string().trim().min(2).max(60),
  handle: z.union([z.literal(""), handleSchema]),
  universityId: z.union([z.literal(""), uuid]),
  customUniversityName: z.string().trim().max(120)
    .refine((name) => !name || name.length >= 3, "Enter at least 3 characters for the institute name."),
  faculty: facultySchema,
  // Unfinished profiles may not have a degree yet. A supplied one must be valid.
  degreeProgram: z.string().trim().pipe(z.union([z.literal(""), degreeProgramSchema])),
  intakeYear: intakeYearSchema,
  bio: z.string().trim().max(280),
  canOfferServices: z.literal("on").optional(),
});
const access = z.discriminatedUnion("operation", [
  target.extend({ operation: z.literal("role"), role: z.enum(userRoleEnum.enumValues), reason }),
  target.extend({ operation: z.literal("status"), status: z.enum(["active", "restricted", "suspended", "deleted"]), reason }),
  target.extend({ operation: z.literal("sessions"), reason }),
  target.extend({ operation: z.literal("note"), reason }),
  target.extend({ operation: z.literal("vouch"), reason }),
  target.extend({ operation: z.literal("purge"), reason, confirmation: z.string().trim().min(1), testOrSpam: z.literal("on") }),
]);

export async function editUserProfile(_state: AdminResult | null, form: FormData) {
  return runAdminMutation("/admin/users", async (tx, actor) => {
    const input = parseAdminForm(profileEdit, form);
    const profile = await lockTarget(tx, input.userId);
    if (profile.accountStatus === "deleted") rejectAdminChange("This account has been deleted.");
    if (profile.onboardingCompletedAt && !isRequiredProfileComplete(input)) {
      rejectAdminChange("A completed profile needs a handle, a university and a degree program.");
    }
    if (input.universityId) {
      const [campus] = await tx.select({ id: universities.id }).from(universities).where(eq(universities.id, input.universityId));
      if (!campus) rejectAdminChange("Select an existing university.");
    }
    await tx.update(userProfiles).set({
      displayName: input.displayName, handle: input.handle || null, universityId: input.universityId || null,
      customUniversityName: input.universityId ? null : input.customUniversityName || null, bio: input.bio || null,
      faculty: input.faculty || null, degreeProgram: input.degreeProgram || null, intakeYear: input.intakeYear,
      canOfferServices: Boolean(input.canOfferServices), updatedAt: new Date(),
    }).where(eq(userProfiles.userId, input.userId));
    await recordEvent(tx, actor, "profile_updated", "Updated profile or academic fields.", input.userId);
    return "Profile saved.";
  }, ["/settings/profile", "/u/[handle]"]);
}

export async function manageUser(_state: AdminResult | null, form: FormData) {
  return runAdminMutation("/admin/users", async (tx, actor) => {
    const input = parseAdminForm(access, form);
    if (input.operation === "vouch") return changeVerification(tx, actor, input.userId, "vouch", input.reason);
    const profile = await lockTarget(tx, input.userId);
    if (input.operation === "status") {
      await setAccountStatus(tx, actor, profile, input.status, input.reason);
      return "Account status updated.";
    }
    if (input.operation === "role") {
      if (profile.accountStatus === "deleted") rejectAdminChange("This account has been deleted.");
      if (profile.role === input.role) rejectAdminChange("This user already has that role.");
      await protectAdmin(tx, actor, profile);
      await tx.update(userProfiles).set({ role: input.role, updatedAt: new Date() }).where(eq(userProfiles.userId, input.userId));
      await recordEvent(tx, actor, "role_changed", `${profile.role} to ${input.role}. ${input.reason}`, input.userId);
      return "Role updated.";
    }
    if (input.operation === "sessions") {
      if (actor === input.userId) rejectAdminChange("Use Sign out to end your own session.");
      const revoked = await tx.delete(session).where(eq(session.userId, input.userId)).returning({ id: session.id });
      await recordEvent(tx, actor, "sessions_revoked", `${revoked.length} sessions. ${input.reason}`, input.userId);
      return "Sessions revoked.";
    }
    if (input.operation === "note") {
      await recordEvent(tx, actor, "moderation_note", input.reason, input.userId);
      return "Note added.";
    }

    await protectAdmin(tx, actor, profile);
    if (profile.accountStatus !== "deleted" || profile.role !== "student") {
      rejectAdminChange("Only soft-deleted student accounts can be permanently deleted.");
    }
    const [account] = await tx.select({ email: user.email }).from(user).where(eq(user.id, input.userId)).for("update");
    if (!account || input.confirmation !== account.email) rejectAdminChange("Type the account email exactly to confirm.");
    const [authoredEvent] = await tx.select({ id: userModerationEvents.id }).from(userModerationEvents)
      .where(eq(userModerationEvents.actorUserId, input.userId)).limit(1);
    const [priorReview] = await tx.select({ id: studentVerifications.id }).from(studentVerifications)
      .where(eq(studentVerifications.reviewedBy, input.userId)).limit(1);
    const [priorAction] = await tx.select({ id: userModerationEvents.id }).from(userModerationEvents)
      .where(and(eq(userModerationEvents.targetUserId, input.userId), ne(userModerationEvents.action, "account_deleted"))).limit(1);
    if (authoredEvent || priorReview || priorAction) rejectAdminChange("This account has moderation history and must be retained.");
    const proofs = await tx.select({ key: studentVerifications.proofObjectKey }).from(studentVerifications)
      .where(and(eq(studentVerifications.userId, input.userId), isNotNull(studentVerifications.proofObjectKey))).for("update");
    await tx.delete(user).where(eq(user.id, input.userId));
    await recordEvent(tx, actor, "user_purged", `Account ${input.userId}. ${input.reason}`);
    for (const { key } of proofs) await deletePrivateProof(key);
    return "Account permanently deleted.";
  }, ["/settings/profile", "/u/[handle]", "/chat"]);
}
