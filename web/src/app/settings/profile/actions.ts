"use server";

import { del, get } from "@vercel/blob";
import { and, eq, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDb, isDatabaseConfigured } from "@/db";
import { withTransaction } from "@/db/transaction";
import {
  session as sessionTable,
  studentVerifications,
  universities,
  userProfiles,
} from "@/db/schema";
import { getAuth, isAuthConfigured } from "@/lib/auth/auth";
import { hashStudentRegNo } from "@/lib/auth/verification";
import {
  isAiPrecheckConfigured,
  runAiStudentIdPrecheck,
  type AiIdPrecheck,
} from "@/lib/verification/ai-precheck";
import {
  handleSchema,
  normalizeSriLankaWhatsApp,
  onboardingSchema,
  parseSkillsInput,
  profileUpdateSchema,
  studentIdSubmissionSchema,
} from "@/lib/validators/profile";

export type ActionState = {
  ok: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  message?: string;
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

  await db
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
    .where(eq(userProfiles.userId, user.id));

  revalidatePath(`/u/${data.handle}`);
  revalidatePath("/settings/profile");
  redirect("/settings/profile?welcome=1");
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

  await db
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
    .where(eq(userProfiles.userId, user.id));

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
  if (!data.proofObjectKey.startsWith(`student-id-proofs/${user.id}/`)) {
    return { ok: false, error: "Invalid proof upload reference." };
  }

  const db = getDb();
  const [profile] = await db
    .select()
    .from(userProfiles)
    .where(eq(userProfiles.userId, user.id))
    .limit(1);

  if (!profile) {
    return { ok: false, error: "Profile not found." };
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
      error: "You already have a verification request awaiting review.",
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

  // Optional AI-assisted ID pre-check (fails open if GEMINI_API_KEY is unset or unreachable).
  let aiPrecheck: AiIdPrecheck | null = null;
  if (isAiPrecheckConfigured() && process.env.BLOB_READ_WRITE_TOKEN) {
    try {
      const blobResult = await get(data.proofObjectKey, {
        access: "private",
        useCache: false,
      });
      if (blobResult && blobResult.statusCode === 200 && blobResult.stream) {
        const imageBytes = await new Response(blobResult.stream).arrayBuffer();
        aiPrecheck = await runAiStudentIdPrecheck({
          imageBytes,
          mimeType: blobResult.blob.contentType || "image/jpeg",
          expectedName: profile.displayName,
          expectedUniversity: expectedUniversityLabel,
          expectedRegNo: data.studentRegNo,
        });
      }
    } catch (err) {
      console.warn("Skipping AI pre-check due to storage read error:", err);
    }
  }

  if (aiPrecheck && (!aiPrecheck.isStudentIdCard || aiPrecheck.readability === "unreadable")) {
    if (process.env.BLOB_READ_WRITE_TOKEN) {
      await del(data.proofObjectKey).catch(() => {
        /* ignore best-effort cleanup */
      });
    }
    return {
      ok: false,
      error: !aiPrecheck.isStudentIdCard
        ? "That image does not look like a university student ID card. Upload a clear photo of your student ID."
        : "The student ID photo looks too blurry to read. Take a clearer photo in good lighting and try again.",
    };
  }

  const submitted = await withTransaction(async (tx) => {
    const [current] = await tx.select().from(userProfiles).where(eq(userProfiles.userId, user.id)).for("update");
    if (!current || current.accountStatus !== "active" || current.verificationStatus === "verified") return false;
    const [pending] = await tx.insert(studentVerifications).values({
      userId: user.id,
      universityId: resolvedUniversityId,
      customUniversityName: resolvedCustomName,
      method: "student_id_card",
      status: "pending",
      studentRegNoHash: regNoHash,
      proofObjectKey: data.proofObjectKey,
      aiPrecheck,
    }).onConflictDoNothing().returning({ id: studentVerifications.id });
    if (!pending) return false;
    await tx.update(userProfiles).set({
      verificationStatus: "pending",
      universityId: current.universityId ?? resolvedUniversityId,
      customUniversityName: current.universityId || current.customUniversityName ? current.customUniversityName : resolvedCustomName,
    }).where(eq(userProfiles.userId, user.id));
    return true;
  });
  if (!submitted) return { ok: false, error: "Your account or verification status changed. Reload and check your verification status." };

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
      .select({ handle: userProfiles.handle, role: userProfiles.role })
      .from(userProfiles)
      .where(eq(userProfiles.userId, user.id))
      .for("update");
    if (!profile || profile.role === "admin") return null;

    // Delete any uploaded ID proofs from Vercel Blob private storage
    const verifications = await db
      .select({
        proofObjectKey: studentVerifications.proofObjectKey,
      })
      .from(studentVerifications)
      .where(eq(studentVerifications.userId, user.id));

    const proofKeys = verifications
      .map((v) => v.proofObjectKey)
      .filter((key): key is string => Boolean(key));

    if (proofKeys.length > 0) {
      if (!process.env.BLOB_READ_WRITE_TOKEN) throw new Error("Private proof storage is unavailable.");
      await del(proofKeys);
    }

    await db
      .update(studentVerifications)
      .set({ proofObjectKey: null })
      .where(eq(studentVerifications.userId, user.id));

    // Soft-delete and scrub PII while keeping FK integrity for audit records
    await db
      .update(userProfiles)
      .set({
        accountStatus: "deleted",
        deletedAt: new Date(),
        handle: null,
        onboardingCompletedAt: null,
        updatedAt: new Date(),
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
  await getAuth().api.signOut({ headers: reqHeaders });

  if (profile?.handle) {
    revalidatePath(`/u/${profile.handle}`);
  }
  redirect("/?deleted=1");
}
