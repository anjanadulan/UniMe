"use server";

import { randomUUID } from "node:crypto";
import {
  hasPrivateProof,
  getPrivateProof,
  isProofStorageConfigured,
} from "@/lib/storage/proofs";
import { and, eq, inArray, ne, sql } from "drizzle-orm";
import { isOwnedProofKey } from "@/lib/verification/proof-file";
import {
  currentUpload,
  discardProofUpload,
  retireUserUploads,
  tryCleanupProofUploads,
} from "@/lib/verification/uploads";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDb, isDatabaseConfigured } from "@/db";
import { withTransaction } from "@/db/transaction";
import {
  session as sessionTable,
  studentVerifications,
  universities,
  userModerationEvents,
  userProfiles,
  verification as verificationTable,
  verificationUploads,
} from "@/db/schema";
import { getAuth, isAuthConfigured } from "@/lib/auth/auth";
import { hashStudentRegNo } from "@/lib/auth/verification";
import { sendStudentVerificationOtpEmail } from "@/lib/email";
import {
  isAiPrecheckConfigured,
  runAiStudentIdPrecheck,
  type AiIdPrecheck,
} from "@/lib/verification/ai-precheck";
import {
  generateSixDigitOtp,
  getUniEmailOtpIdentifier,
  hashUniEmailOtp,
  maskEmailAddress,
  parseStoredOtpState,
  UNI_EMAIL_OTP_COOLDOWN_MS,
  UNI_EMAIL_OTP_MAX_ATTEMPTS,
  UNI_EMAIL_OTP_MAX_SENDS_PER_HOUR,
  UNI_EMAIL_OTP_TTL_MINUTES,
  UNI_EMAIL_OTP_TTL_MS,
  verifyUniEmailOtpHash,
  type StoredUniEmailOtpState,
} from "@/lib/verification/uni-email-otp";
import {
  checkIndexMatchesUniEmail,
  emailMatchesAllowedDomains,
  handleSchema,
  normalizeSriLankaWhatsApp,
  onboardingSchema,
  parseSkillsInput,
  profileUpdateSchema,
  requestUniEmailOtpSchema,
  studentIdSubmissionSchema,
  verifyUniEmailOtpSchema,
} from "@/lib/validators/profile";

export type ActionState = {
  ok: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  message?: string;
};

export type UniEmailOtpState = ActionState & {
  step?: "form" | "otp_sent" | "verified";
  maskedEmail?: string;
  universityName?: string;
  cooldownUntil?: number;
};

async function requireAuthedUser() {
  if (!isAuthConfigured() || !isDatabaseConfigured()) {
    throw new Error("Backend is not configured yet.");
  }
  const reqHeaders = await headers();
  const currentSession = await getAuth().api.getSession({
    headers: reqHeaders,
  });
  if (!currentSession?.user) {
    redirect("/login");
  }
  return { user: currentSession.user, reqHeaders };
}

export async function checkHandleAvailabilityAction(
  rawHandle: string
): Promise<{ available: boolean; reason?: string; normalized?: string }> {
  const parsed = handleSchema.safeParse(rawHandle);
  if (!parsed.success) {
    return {
      available: false,
      reason: parsed.error.issues[0]?.message ?? "Invalid username.",
    };
  }

  if (!isAuthConfigured() || !isDatabaseConfigured()) {
    return { available: true, normalized: parsed.data };
  }

  const currentSession = await getAuth().api.getSession({
    headers: await headers(),
  });

  const db = getDb();
  const conditions = [sql`lower(${userProfiles.handle}) = ${parsed.data}`];
  if (currentSession?.user) {
    conditions.push(ne(userProfiles.userId, currentSession.user.id));
  }

  const [taken] = await db
    .select({ userId: userProfiles.userId })
    .from(userProfiles)
    .where(and(...conditions))
    .limit(1);

  if (taken) {
    return { available: false, reason: "That username is already taken." };
  }

  return { available: true, normalized: parsed.data };
}

export async function completeOnboardingAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { user } = await requireAuthedUser();

  const parsed = onboardingSchema.safeParse({
    handle: String(formData.get("handle") ?? ""),
    displayName: String(formData.get("displayName") ?? ""),
    universityId: String(formData.get("universityId") ?? ""),
    customUniversityName: String(formData.get("customUniversityName") ?? ""),
    faculty: String(formData.get("faculty") ?? ""),
    degreeProgram: String(formData.get("degreeProgram") ?? ""),
    intakeYear: String(formData.get("intakeYear") ?? ""),
    bio: String(formData.get("bio") ?? ""),
    skillsRaw: String(formData.get("skills") ?? ""),
    canOfferServices: formData.get("canOfferServices") === "on",
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { ok: false, error: "Check the highlighted fields.", fieldErrors };
  }

  const data = parsed.data;
  const db = getDb();

  const [taken] = await db
    .select({ userId: userProfiles.userId })
    .from(userProfiles)
    .where(
      and(
        sql`lower(${userProfiles.handle}) = ${data.handle}`,
        ne(userProfiles.userId, user.id)
      )
    )
    .limit(1);

  if (taken) {
    return {
      ok: false,
      fieldErrors: { handle: "That username is already taken." },
    };
  }

  const isOtherUni = data.universityId === "__other__" || !data.universityId;
  let resolvedUniversityId: string | null = null;
  let resolvedCustomName: string | null = null;

  if (isOtherUni) {
    resolvedCustomName = data.customUniversityName;
  } else {
    const [uni] = await db
      .select({ id: universities.id })
      .from(universities)
      .where(and(eq(universities.id, data.universityId), eq(universities.isActive, true)))
      .limit(1);
    if (!uni) {
      return {
        ok: false,
        fieldErrors: { universityId: "Selected university is not valid." },
      };
    }
    resolvedUniversityId = uni.id;
  }

  const [saved] = await db
    .update(userProfiles)
    .set({
      handle: data.handle,
      displayName: data.displayName,
      universityId: resolvedUniversityId,
      customUniversityName: resolvedCustomName,
      faculty: data.faculty || null,
      degreeProgram: data.degreeProgram || null,
      intakeYear: data.intakeYear,
      bio: data.bio || null,
      skills: parseSkillsInput(data.skillsRaw),
      canOfferServices: data.canOfferServices,
      onboardingCompletedAt: new Date(),
    })
    .where(and(eq(userProfiles.userId, user.id), ne(userProfiles.accountStatus, "deleted")))
    .returning({ id: userProfiles.userId });
  if (!saved) return { ok: false, error: "Your profile is no longer available." };

  revalidatePath(`/u/${data.handle}`);
  revalidatePath("/settings/profile");
  revalidatePath("/");
  redirect("/?welcome=1");
}

export async function saveQuickOnboardingAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { user } = await requireAuthedUser();

  const parsed = onboardingSchema.safeParse({
    handle: String(formData.get("handle") ?? ""),
    displayName: String(formData.get("displayName") ?? ""),
    universityId: String(formData.get("universityId") ?? ""),
    customUniversityName: String(formData.get("customUniversityName") ?? ""),
    faculty: String(formData.get("faculty") ?? ""),
    degreeProgram: String(formData.get("degreeProgram") ?? ""),
    intakeYear: String(formData.get("intakeYear") ?? ""),
    bio: "",
    skillsRaw: "",
    canOfferServices: false,
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return {
      ok: false,
      error: "Please fill in all required fields before continuing.",
      fieldErrors,
    };
  }

  const data = parsed.data;
  const db = getDb();

  const [current] = await db
    .select({
      onboardingCompletedAt: userProfiles.onboardingCompletedAt,
      handle: userProfiles.handle,
    })
    .from(userProfiles)
    .where(eq(userProfiles.userId, user.id))
    .limit(1);

  if (!current) {
    return { ok: false, error: "Profile not found." };
  }

  const [taken] = await db
    .select({ userId: userProfiles.userId })
    .from(userProfiles)
    .where(
      and(
        sql`lower(${userProfiles.handle}) = ${data.handle}`,
        ne(userProfiles.userId, user.id)
      )
    )
    .limit(1);

  if (taken) {
    return {
      ok: false,
      error: "That username is already taken.",
      fieldErrors: { handle: "That username is already taken." },
    };
  }

  const isOtherUni = data.universityId === "__other__" || !data.universityId;
  let resolvedUniversityId: string | null = null;
  let resolvedCustomName: string | null = null;

  if (isOtherUni) {
    resolvedCustomName = data.customUniversityName;
  } else {
    const [uni] = await db
      .select({ id: universities.id })
      .from(universities)
      .where(and(eq(universities.id, data.universityId), eq(universities.isActive, true)))
      .limit(1);
    if (!uni) {
      return {
        ok: false,
        fieldErrors: { universityId: "Selected university is not valid." },
      };
    }
    resolvedUniversityId = uni.id;
  }

  const [saved] = await db
    .update(userProfiles)
    .set({
      handle: data.handle,
      displayName: data.displayName,
      universityId: resolvedUniversityId,
      customUniversityName: resolvedCustomName,
      ...(formData.has("faculty") ? { faculty: data.faculty || null } : {}),
      degreeProgram: data.degreeProgram,
      ...(formData.has("intakeYear") ? { intakeYear: data.intakeYear } : {}),
      onboardingCompletedAt: current.onboardingCompletedAt ?? new Date(),
      updatedAt: new Date(),
    })
    .where(and(eq(userProfiles.userId, user.id), ne(userProfiles.accountStatus, "deleted")))
    .returning({ id: userProfiles.userId });
  if (!saved) return { ok: false, error: "Your profile is no longer available." };

  if (current.handle && current.handle !== data.handle) {
    revalidatePath(`/u/${current.handle}`);
  }
  revalidatePath(`/u/${data.handle}`);
  revalidatePath("/settings/profile");

  return { ok: true, message: "Profile details saved!" };
}

export async function updateProfileAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { user } = await requireAuthedUser();

  const parsed = profileUpdateSchema.safeParse({
    handle: String(formData.get("handle") ?? ""),
    displayName: String(formData.get("displayName") ?? ""),
    universityId: String(formData.get("universityId") ?? ""),
    customUniversityName: String(formData.get("customUniversityName") ?? ""),
    faculty: String(formData.get("faculty") ?? ""),
    degreeProgram: String(formData.get("degreeProgram") ?? ""),
    intakeYear: String(formData.get("intakeYear") ?? ""),
    bio: String(formData.get("bio") ?? ""),
    skillsRaw: String(formData.get("skills") ?? ""),
    canOfferServices: formData.get("canOfferServices") === "on",
    whatsappRaw: String(formData.get("whatsappNumber") ?? ""),
    contactPreference:
      formData.get("contactPreference") === "whatsapp_on_accept"
        ? "whatsapp_on_accept"
        : "in_app",
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { ok: false, error: "Check the highlighted fields.", fieldErrors };
  }

  const data = parsed.data;
  const db = getDb();

  const [current] = await db
    .select()
    .from(userProfiles)
    .where(eq(userProfiles.userId, user.id))
    .limit(1);

  if (!current) {
    return { ok: false, error: "Profile not found." };
  }

  const [taken] = await db
    .select({ userId: userProfiles.userId })
    .from(userProfiles)
    .where(
      and(
        sql`lower(${userProfiles.handle}) = ${data.handle}`,
        ne(userProfiles.userId, user.id)
      )
    )
    .limit(1);

  if (taken) {
    return {
      ok: false,
      fieldErrors: { handle: "That username is already taken." },
    };
  }

  const isOtherUni = data.universityId === "__other__" || !data.universityId;
  let resolvedUniversityId: string | null = null;
  let resolvedCustomName: string | null = null;

  if (isOtherUni) {
    resolvedCustomName = data.customUniversityName;
  } else {
    const [uni] = await db
      .select({ id: universities.id })
      .from(universities)
      .where(and(eq(universities.id, data.universityId), eq(universities.isActive, true)))
      .limit(1);
    if (!uni) {
      return {
        ok: false,
        fieldErrors: { universityId: "Selected university is not valid." },
      };
    }
    resolvedUniversityId = uni.id;
  }

  const whatsappNumber = data.whatsappRaw.trim()
    ? normalizeSriLankaWhatsApp(data.whatsappRaw)
    : null;

  const [saved] = await db
    .update(userProfiles)
    .set({
      handle: data.handle,
      displayName: data.displayName,
      universityId: resolvedUniversityId,
      customUniversityName: resolvedCustomName,
      faculty: data.faculty || null,
      degreeProgram: data.degreeProgram || null,
      intakeYear: data.intakeYear,
      bio: data.bio || null,
      skills: parseSkillsInput(data.skillsRaw),
      canOfferServices: data.canOfferServices,
      whatsappNumber,
      contactPreference: data.contactPreference,
      onboardingCompletedAt: current.onboardingCompletedAt ?? new Date(),
    })
    .where(and(eq(userProfiles.userId, user.id), ne(userProfiles.accountStatus, "deleted")))
    .returning({ id: userProfiles.userId });
  if (!saved) return { ok: false, error: "Your profile is no longer available." };

  if (current.handle && current.handle !== data.handle) {
    revalidatePath(`/u/${current.handle}`);
  }
  revalidatePath(`/u/${data.handle}`);
  revalidatePath("/settings/profile");

  return { ok: true, message: "Profile updated." };
}

export async function submitStudentIdVerificationAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { user } = await requireAuthedUser();

  const parsed = studentIdSubmissionSchema.safeParse({
    universityId: String(formData.get("universityId") ?? ""),
    customUniversityName: String(formData.get("customUniversityName") ?? ""),
    studentRegNo: String(formData.get("studentRegNo") ?? ""),
    proofObjectKey: String(formData.get("proofObjectKey") ?? ""),
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { ok: false, error: "Check the verification fields.", fieldErrors };
  }

  const data = parsed.data;
  const invalidUpload: ActionState = {
    ok: false,
    fieldErrors: { proofObjectKey: "This photo is missing, expired or replaced. Upload it again." },
  };
  const storageUnavailable: ActionState = {
    ok: false,
    error: "We couldn't confirm your private ID upload. Please try again later.",
  };
  if (!isOwnedProofKey(user.id, data.proofObjectKey)) return invalidUpload;
  if (!isProofStorageConfigured()) return storageUnavailable;

  const db = getDb();
  const [profile] = await db
    .select()
    .from(userProfiles)
    .where(eq(userProfiles.userId, user.id))
    .limit(1);

  if (profile?.accountStatus !== "active") {
    return { ok: false, error: "Your account is not eligible for verification." };
  }
  if (profile.verificationStatus === "verified") {
    return { ok: true, message: "Your student account is already verified." };
  }

  const [existingPending] = await db
    .select({ id: studentVerifications.id })
    .from(studentVerifications)
    .where(
      and(
        eq(studentVerifications.userId, user.id),
        eq(studentVerifications.status, "pending")
      )
    )
    .limit(1);

  if (existingPending) {
    return {
      ok: false,
      fieldErrors: { proofObjectKey: "You already have a verification request awaiting review." },
    };
  }

  const isOtherUni = data.universityId === "__other__" || !data.universityId;
  const resolvedUniversityId = isOtherUni ? null : data.universityId;
  const resolvedCustomName = isOtherUni ? data.customUniversityName : null;

  let expectedUniversityLabel = resolvedCustomName ?? "Unknown university";
  if (resolvedUniversityId) {
    const [uniRow] = await db
      .select({ name: universities.name, shortName: universities.shortName })
      .from(universities)
      .where(eq(universities.id, resolvedUniversityId))
      .limit(1);
    if (uniRow) {
      expectedUniversityLabel = `${uniRow.name} (${uniRow.shortName})`;
    }
  }

  const campusScope = resolvedUniversityId ?? resolvedCustomName ?? "unknown";
  let regNoHash: string;
  try {
    regNoHash = hashStudentRegNo(campusScope, data.studentRegNo);
  } catch {
    return {
      ok: false,
      error: "Verification secret is not configured on the server yet.",
    };
  }

  const [duplicateReg] = await db
    .select({ id: studentVerifications.id })
    .from(studentVerifications)
    .where(
      and(
        eq(studentVerifications.status, "approved"),
        eq(studentVerifications.studentRegNoHash, regNoHash)
      )
    )
    .limit(1);

  if (duplicateReg) {
    return {
      ok: false,
      error:
        "That student registration number is already linked to a verified account.",
    };
  }

  // R2 and the current upload ticket are required even when AI is disabled.
  // Keep the optional, slow AI call outside the transaction; check and lock
  // the ticket again at commit in case of a replacement, expiry or closure.
  const [ticket] = await db.select({ key: verificationUploads.objectKey })
    .from(verificationUploads).where(currentUpload(user.id, data.proofObjectKey)).limit(1);
  if (!ticket) return invalidUpload;

  let aiPrecheck: AiIdPrecheck | null = null;
  if (isAiPrecheckConfigured()) {
    let imageBytes: ArrayBuffer;
    let mimeType: string;
    try {
      const proof = await getPrivateProof(ticket.key);
      if (!proof) {
        await discardProofUpload(user.id, ticket.key);
        return invalidUpload;
      }
      mimeType = proof.contentType;
      imageBytes = await new Response(proof.body).arrayBuffer();
    } catch {
      return storageUnavailable;
    }
    aiPrecheck = await runAiStudentIdPrecheck({
      imageBytes,
      mimeType,
      expectedName: profile.displayName,
      expectedUniversity: expectedUniversityLabel,
      expectedRegNo: data.studentRegNo,
    });
  }

  if (aiPrecheck && (!aiPrecheck.isStudentIdCard || aiPrecheck.readability === "unreadable")) {
    await discardProofUpload(user.id, ticket.key);
    return {
      ok: false,
      fieldErrors: {
        proofObjectKey: !aiPrecheck.isStudentIdCard
          ? "That image does not look like a university student ID card. Upload a clear photo of your student ID."
          : "The student ID photo looks too blurry to read. Take a clearer photo in good lighting and try again.",
      },
    };
  }

  const submitted = await withTransaction(async (tx) => {
    const [current] = await tx.select().from(userProfiles).where(eq(userProfiles.userId, user.id)).for("update");
    if (current?.accountStatus !== "active" || current.verificationStatus !== "unverified") return "changed";

    const [upload] = await tx.select().from(verificationUploads)
      .where(currentUpload(user.id, ticket.key)).for("update");
    if (!upload) return "invalid";
    try {
      if (!(await hasPrivateProof(upload.objectKey))) return "invalid";
    } catch {
      return "unavailable";
    }
    const [pending] = await tx.insert(studentVerifications).values({
      userId: user.id,
      universityId: resolvedUniversityId,
      customUniversityName: resolvedCustomName,
      method: "student_id_card",
      status: "pending",
      studentRegNoHash: regNoHash,
      proofObjectKey: upload.objectKey,
      aiPrecheck,
    }).onConflictDoNothing().returning({ id: studentVerifications.id });
    if (!pending) return "changed";
    // Claim and review row commit together; a rollback restores eligibility.
    await tx.delete(verificationUploads).where(eq(verificationUploads.objectKey, upload.objectKey));
    await tx.update(userProfiles).set({
      verificationStatus: "pending",
      universityId: current.universityId ?? resolvedUniversityId,
      customUniversityName: current.universityId || current.customUniversityName ? current.customUniversityName : resolvedCustomName,
    }).where(eq(userProfiles.userId, user.id));
    return "submitted";
  });
  if (submitted === "unavailable") return storageUnavailable;
  if (submitted === "invalid") {
    await discardProofUpload(user.id, ticket.key);
    return invalidUpload;
  }
  if (submitted === "changed") {
    return { ok: false, fieldErrors: { proofObjectKey: "Your account or verification status changed. Reload to check your status." } };
  }

  revalidatePath("/settings/profile");
  if (profile.handle) revalidatePath(`/u/${profile.handle}`);

  return {
    ok: true,
    message:
      "Student ID submitted for review. Your photo will be deleted automatically once reviewed.",
  };
}

export async function deleteAccountAction(): Promise<void> {
  const { user, reqHeaders } = await requireAuthedUser();
  const profile = await withTransaction(async (db) => {
    const [profile] = await db
      .select({ handle: userProfiles.handle, role: userProfiles.role, status: userProfiles.accountStatus })
      .from(userProfiles)
      .where(eq(userProfiles.userId, user.id))
      .for("update");
    if (!profile || profile.role === "admin" || profile.status === "deleted") return null;

    // Keep the database transition atomic. Transfer known, owned proofs to
    // the retryable deletion queue before unlinking them. R2 runs after commit.
    await retireUserUploads(db, user.id);
    const verifications = await db
      .select({ key: studentVerifications.proofObjectKey })
      .from(studentVerifications)
      .where(eq(studentVerifications.userId, user.id))
      .for("update");
    const proofKeys = verifications.flatMap(({ key }) => {
      if (!key) return [];
      if (isOwnedProofKey(user.id, key)) return [key];
      console.warn("Unexpected legacy proof reference; manual review required.");
      return [];
    });
    const now = new Date();
    if (proofKeys.length) {
      await db.insert(verificationUploads).values(proofKeys.map((objectKey) => ({
        objectKey, userId: user.id, stage: "retired" as const, expiresAt: now,
      }))).onConflictDoNothing();
      await db.update(studentVerifications).set({ proofObjectKey: null }).where(and(
        eq(studentVerifications.userId, user.id),
        inArray(studentVerifications.proofObjectKey, proofKeys)
      ));
    }
    await db.update(studentVerifications)
      .set({ status: "expired", expiresAt: now })
      .where(and(eq(studentVerifications.userId, user.id), eq(studentVerifications.status, "pending")));
    await db.update(studentVerifications).set({ aiPrecheck: null })
      .where(eq(studentVerifications.userId, user.id));
    await db.delete(verificationTable)
      .where(eq(verificationTable.identifier, getUniEmailOtpIdentifier(user.id)));

    // Close, do not hard-delete: retain sign-in identity, prior verification
    // decisions, chat and audit records. The deleted profile blocks auto-enrolment.
    await db
      .update(userProfiles)
      .set({
        accountStatus: "deleted",
        deletedAt: now,
        statusReason: null,
        universityId: null,
        customUniversityName: null,
        intakeYear: null,
        verificationStatus: "unverified",
        verifiedAt: null,
        avatarSeed: randomUUID(),
        handle: null,
        onboardingCompletedAt: null,
        updatedAt: now,
        displayName: "Deleted student",
        avatarUrl: null,
        bio: null,
        faculty: null,
        degreeProgram: null,
        skills: [],
        canOfferServices: false,
        whatsappNumber: null,
        contactPreference: "in_app",
      })
      .where(eq(userProfiles.userId, user.id));

    // Revoke all active sessions for this user and clear browser cookie
    await db.delete(sessionTable).where(eq(sessionTable.userId, user.id));
    return profile;
  });
  if (!profile) redirect("/settings/profile");
  await tryCleanupProofUploads(user.id);
  await getAuth().api.signOut({ headers: reqHeaders });

  if (profile?.handle) {
    revalidatePath(`/u/${profile.handle}`);
  }
  redirect("/?closed=1");
}


export async function requestUniEmailOtpAction(
  _prev: UniEmailOtpState,
  formData: FormData
): Promise<UniEmailOtpState> {
  const { user } = await requireAuthedUser();

  const parsed = requestUniEmailOtpSchema.safeParse({
    universityId: String(formData.get("universityId") ?? ""),
    studentRegNo: String(formData.get("studentRegNo") ?? ""),
    uniEmail: String(formData.get("uniEmail") ?? ""),
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return {
      ok: false,
      step: "form",
      error: "Check the highlighted verification fields.",
      fieldErrors,
    };
  }

  const { universityId, studentRegNo, uniEmail } = parsed.data;
  const db = getDb();

  const [profile] = await db
    .select()
    .from(userProfiles)
    .where(eq(userProfiles.userId, user.id))
    .limit(1);

  if (!profile || profile.accountStatus !== "active") {
    return {
      ok: false,
      step: "form",
      error: "Your account is not eligible for verification.",
    };
  }

  if (profile.verificationStatus === "verified") {
    return {
      ok: true,
      step: "verified",
      message: "Your student account is already verified.",
    };
  }

  const [revocation] = await db
    .select({ id: userModerationEvents.id })
    .from(userModerationEvents)
    .where(
      and(
        eq(userModerationEvents.targetUserId, user.id),
        eq(userModerationEvents.action, "verification_revoked")
      )
    )
    .limit(1);

  if (revocation) {
    return {
      ok: false,
      step: "form",
      error:
        "Automatic verification is disabled for this account. Please contact a UniMe moderator.",
    };
  }

  // Layer 1: Confirm university exists and email domain belongs to that exact university
  const [uni] = await db
    .select()
    .from(universities)
    .where(
      and(eq(universities.id, universityId), eq(universities.isActive, true))
    )
    .limit(1);

  if (!uni) {
    return {
      ok: false,
      step: "form",
      fieldErrors: { universityId: "Selected university is not valid." },
    };
  }

  if (uni.allowedEmailDomains.length === 0) {
    return {
      ok: false,
      step: "form",
      error: `${uni.name} does not have campus email domains configured yet. Please verify using your Student ID card.`,
    };
  }

  if (!emailMatchesAllowedDomains(uniEmail, uni.allowedEmailDomains)) {
    const allowedList = uni.allowedEmailDomains
      .map((d) => `@${d}`)
      .join(", ");
    return {
      ok: false,
      step: "form",
      fieldErrors: {
        uniEmail: `Use your ${uni.shortName} student email (${allowedList}). Personal emails like Gmail cannot be used here.`,
      },
    };
  }

  // Layer 2: Cross-check index/registration number against index-based campus emails
  const indexCheck = checkIndexMatchesUniEmail(studentRegNo, uniEmail);
  if (!indexCheck.ok) {
    return {
      ok: false,
      step: "form",
      fieldErrors: { studentRegNo: indexCheck.reason },
    };
  }

  let regNoHash: string;
  try {
    regNoHash = hashStudentRegNo(uni.id, studentRegNo);
  } catch {
    return {
      ok: false,
      step: "form",
      error: "Verification secret is not configured on the server yet.",
    };
  }

  // Layer 5 (pre-check): Ensure neither email nor reg number is already claimed by another user
  const [duplicateEmail, duplicateReg] = await Promise.all([
    db
      .select({ userId: studentVerifications.userId })
      .from(studentVerifications)
      .where(
        and(
          eq(studentVerifications.status, "approved"),
          sql`lower(${studentVerifications.uniEmail}) = ${uniEmail}`
        )
      )
      .limit(1),
    db
      .select({ userId: studentVerifications.userId })
      .from(studentVerifications)
      .where(
        and(
          eq(studentVerifications.status, "approved"),
          eq(studentVerifications.universityId, uni.id),
          eq(studentVerifications.studentRegNoHash, regNoHash)
        )
      )
      .limit(1),
  ]);

  if (duplicateEmail[0] && duplicateEmail[0].userId !== user.id) {
    return {
      ok: false,
      step: "form",
      fieldErrors: {
        uniEmail: "That student email is already linked to a verified account.",
      },
    };
  }

  if (duplicateReg[0] && duplicateReg[0].userId !== user.id) {
    return {
      ok: false,
      step: "form",
      fieldErrors: {
        studentRegNo:
          "That student registration / index number is already linked to a verified account.",
      },
    };
  }

  // Layer 4: Rate-limit OTP sends (60s cooldown + max 5 sends per rolling hour)
  const identifier = getUniEmailOtpIdentifier(user.id);
  const now = Date.now();
  const oneHourAgo = now - 60 * 60 * 1000;

  const [existingRow] = await db
    .select()
    .from(verificationTable)
    .where(eq(verificationTable.identifier, identifier))
    .limit(1);

  const prevState = existingRow ? parseStoredOtpState(existingRow.value) : null;
  const recentSends = (prevState?.sentAt ?? []).filter((ts) => ts > oneHourAgo);

  if (recentSends.length > 0) {
    const lastSent = recentSends[recentSends.length - 1];
    const elapsed = now - lastSent;
    if (elapsed < UNI_EMAIL_OTP_COOLDOWN_MS) {
      const waitSec = Math.ceil((UNI_EMAIL_OTP_COOLDOWN_MS - elapsed) / 1000);
      return {
        ok: false,
        step: "otp_sent",
        maskedEmail: maskEmailAddress(prevState?.uniEmail ?? uniEmail),
        universityName: prevState?.universityName ?? uni.name,
        cooldownUntil: lastSent + UNI_EMAIL_OTP_COOLDOWN_MS,
        error: `Please wait ${waitSec}s before requesting a new code.`,
      };
    }
  }

  if (recentSends.length >= UNI_EMAIL_OTP_MAX_SENDS_PER_HOUR) {
    return {
      ok: false,
      step: "form",
      error:
        "Too many verification codes requested in the past hour. Try again later or verify using your Student ID card.",
    };
  }

  // Layer 3: Generate cryptographic 6-digit OTP and store HMAC hash only
  const otp = generateSixDigitOtp();
  let otpHash: string;
  try {
    otpHash = hashUniEmailOtp(user.id, uniEmail, otp);
  } catch {
    return {
      ok: false,
      step: "form",
      error: "Verification secret is not configured on the server yet.",
    };
  }

  const nextState: StoredUniEmailOtpState = {
    universityId: uni.id,
    universityName: uni.name,
    uniEmail,
    studentRegNoHash: regNoHash,
    otpHash,
    attempts: 0,
    sentAt: [...recentSends, now],
  };

  const expiresAt = new Date(now + UNI_EMAIL_OTP_TTL_MS);

  // Send email first before overwriting existing valid OTP state
  const mailResult = await sendStudentVerificationOtpEmail({
    to: uniEmail,
    displayName: profile.displayName,
    handle: profile.handle,
    universityName: uni.name,
    otp,
    expiresMinutes: UNI_EMAIL_OTP_TTL_MINUTES,
  });

  if (!mailResult.ok) {
    return {
      ok: false,
      step: "form",
      error: mailResult.error,
    };
  }

  // An email may have been in flight when the account was closed. Serialize
  // with closure so no OTP containing personal details is re-created afterward.
  const saved = await withTransaction(async (tx) => {
    const [current] = await tx.select({ status: userProfiles.accountStatus }).from(userProfiles)
      .where(eq(userProfiles.userId, user.id)).for("update");
    if (current?.status !== "active") return false;
    await tx.delete(verificationTable).where(eq(verificationTable.identifier, identifier));
    await tx.insert(verificationTable).values({
      id: randomUUID(),
      identifier,
      value: JSON.stringify(nextState),
      expiresAt,
    });
    return true;
  });
  if (!saved) return { ok: false, step: "form", error: "Account is no longer eligible for verification." };

  const maskedEmail = maskEmailAddress(uniEmail);
  const devHint =
    mailResult.provider === "dev_console"
      ? " (Dev mode: check your server terminal for the 6-digit code.)"
      : "";

  return {
    ok: true,
    step: "otp_sent",
    maskedEmail,
    universityName: uni.name,
    cooldownUntil: now + UNI_EMAIL_OTP_COOLDOWN_MS,
    message: `6-digit code sent to ${maskedEmail}. Check Spam / Junk if you don't see it within a minute.${devHint}`,
  };
}

async function runUniEmailOtpVerification(
  rawOtp: string,
  prev?: Partial<UniEmailOtpState>
): Promise<UniEmailOtpState> {
  const { user } = await requireAuthedUser();

  const parsed = verifyUniEmailOtpSchema.safeParse({
    otp: rawOtp,
  });

  if (!parsed.success) {
    return {
      ok: false,
      step: "otp_sent",
      maskedEmail: prev?.maskedEmail,
      universityName: prev?.universityName,
      cooldownUntil: prev?.cooldownUntil,
      fieldErrors: {
        otp:
          parsed.error.issues[0]?.message ??
          "Enter the 6-digit verification code.",
      },
    };
  }

  const db = getDb();
  const identifier = getUniEmailOtpIdentifier(user.id);
  const [row] = await db
    .select()
    .from(verificationTable)
    .where(eq(verificationTable.identifier, identifier))
    .limit(1);

  if (!row) {
    return {
      ok: false,
      step: "form",
      error: "No active verification code found. Request a new code.",
    };
  }

  const state = parseStoredOtpState(row.value);
  if (!state) {
    await db
      .delete(verificationTable)
      .where(eq(verificationTable.id, row.id));
    return {
      ok: false,
      step: "form",
      error: "Verification session expired. Request a new code.",
    };
  }

  if (row.expiresAt.getTime() <= Date.now()) {
    await db
      .delete(verificationTable)
      .where(eq(verificationTable.id, row.id));
    return {
      ok: false,
      step: "form",
      error: "That code has expired. Request a new 6-digit code.",
    };
  }

  if (state.attempts >= UNI_EMAIL_OTP_MAX_ATTEMPTS) {
    await db
      .delete(verificationTable)
      .where(eq(verificationTable.id, row.id));
    return {
      ok: false,
      step: "form",
      error: "Too many incorrect attempts. Request a new 6-digit code.",
    };
  }

  let matched = false;
  try {
    matched = verifyUniEmailOtpHash(
      user.id,
      state.uniEmail,
      parsed.data.otp,
      state.otpHash
    );
  } catch {
    return {
      ok: false,
      step: "otp_sent",
      maskedEmail: maskEmailAddress(state.uniEmail),
      universityName: state.universityName,
      error: "Verification secret is not configured on the server yet.",
    };
  }

  if (!matched) {
    const nextAttempts = state.attempts + 1;
    const remaining = UNI_EMAIL_OTP_MAX_ATTEMPTS - nextAttempts;

    if (remaining <= 0) {
      await db
        .delete(verificationTable)
        .where(eq(verificationTable.id, row.id));
      return {
        ok: false,
        step: "form",
        error: "Too many incorrect attempts. Request a new 6-digit code.",
      };
    }

    await db
      .update(verificationTable)
      .set({
        value: JSON.stringify({ ...state, attempts: nextAttempts }),
        updatedAt: new Date(),
      })
      .where(eq(verificationTable.id, row.id));

    return {
      ok: false,
      step: "otp_sent",
      maskedEmail: maskEmailAddress(state.uniEmail),
      universityName: state.universityName,
      cooldownUntil: prev?.cooldownUntil,
      fieldErrors: {
        otp: `Incorrect code. ${remaining} ${remaining === 1 ? "attempt" : "attempts"} left.`,
      },
    };
  }

  // Atomic commit: verify email domain, revocation, uniqueness, approve student, consume OTP
  const now = new Date();
  const txResult = await withTransaction(async (tx) => {
    const [current] = await tx
      .select()
      .from(userProfiles)
      .where(eq(userProfiles.userId, user.id))
      .for("update");

    if (!current || current.accountStatus !== "active") {
      return { ok: false as const, error: "Account is not eligible for verification." };
    }

    if (current.verificationStatus === "verified") {
      await tx
        .delete(verificationTable)
        .where(eq(verificationTable.identifier, identifier));
      return { ok: true as const, handle: current.handle };
    }

    const [revocation] = await tx
      .select({ id: userModerationEvents.id })
      .from(userModerationEvents)
      .where(
        and(
          eq(userModerationEvents.targetUserId, user.id),
          eq(userModerationEvents.action, "verification_revoked")
        )
      )
      .limit(1);

    if (revocation) {
      return {
        ok: false as const,
        error: "Automatic verification is disabled for this account.",
      };
    }

    const [uniRow] = await tx
      .select()
      .from(universities)
      .where(
        and(
          eq(universities.id, state.universityId),
          eq(universities.isActive, true)
        )
      )
      .limit(1);

    if (
      !uniRow ||
      !emailMatchesAllowedDomains(state.uniEmail, uniRow.allowedEmailDomains)
    ) {
      return {
        ok: false as const,
        error: "University domain configuration changed. Please try again.",
      };
    }

    const [claimed] = await tx
      .insert(studentVerifications)
      .values({
        userId: user.id,
        universityId: uniRow.id,
        method: "uni_email_otp",
        status: "approved",
        uniEmail: state.uniEmail,
        studentRegNoHash: state.studentRegNoHash,
        reviewedAt: now,
      })
      .onConflictDoNothing()
      .returning({ id: studentVerifications.id });

    if (!claimed) {
      return {
        ok: false as const,
        error:
          "That student email or registration number was already claimed by another verified account.",
      };
    }

    await tx
      .update(userProfiles)
      .set({
        universityId: uniRow.id,
        customUniversityName: null,
        verificationStatus: "verified",
        verifiedAt: now,
      })
      .where(eq(userProfiles.userId, user.id));

    await tx
      .delete(verificationTable)
      .where(eq(verificationTable.identifier, identifier));

    return { ok: true as const, handle: current.handle };
  });

  if (!txResult.ok) {
    return {
      ok: false,
      step: "form",
      error: txResult.error,
    };
  }

  revalidatePath("/settings/profile");
  revalidatePath("/chat");
  revalidatePath("/ai");
  if (txResult.handle) revalidatePath(`/u/${txResult.handle}`);

  return {
    ok: true,
    step: "verified",
    message:
      "Student email verified! Your Verified Student badge, Campus Chat, and UniMe AI are now unlocked.",
  };
}

export async function verifyUniEmailOtpAction(
  prev: UniEmailOtpState,
  formData: FormData
): Promise<UniEmailOtpState> {
  return runUniEmailOtpVerification(String(formData.get("otp") ?? ""), prev);
}

export async function autoVerifyUniEmailOtpAction(
  rawOtp: string
): Promise<UniEmailOtpState> {
  return runUniEmailOtpVerification(rawOtp);
}
