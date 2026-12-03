import { createHmac, randomBytes } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { withTransaction } from "@/db/transaction";
import { refreshAccountStatus } from "./account-status";
import {
  account,
  studentVerifications,
  universities,
  userModerationEvents,
  userProfiles,
  type University,
  type UserProfile,
} from "@/db/schema";

export type SessionAuthUser = {
  id: string;
  email: string;
  emailVerified: boolean;
  name: string;
  image?: string | null;
};

export function extractEmailDomain(email: string): string | null {
  const trimmed = email.trim().toLowerCase();
  const atIndex = trimmed.lastIndexOf("@");
  if (atIndex === -1 || atIndex === trimmed.length - 1) return null;
  return trimmed.slice(atIndex + 1);
}

export async function matchUniversityByEmail(
  email: string
): Promise<University | null> {
  const domain = extractEmailDomain(email);
  if (!domain) return null;

  const db = getDb();
  const activeUniversities = await db
    .select()
    .from(universities)
    .where(eq(universities.isActive, true));

  // Prefer the most specific matching domain (e.g. `stu.ucsc.cmb.ac.lk` over `cmb.ac.lk`).
  let bestMatch: { uni: University; specificity: number } | null = null;
  for (const uni of activeUniversities) {
    for (const rawAllowed of uni.allowedEmailDomains) {
      const allowed = rawAllowed.trim().toLowerCase();
      if (!allowed) continue;
      if (domain === allowed || domain.endsWith(`.${allowed}`)) {
        const specificity = allowed.length + (domain === allowed ? 100 : 0);
        if (!bestMatch || specificity > bestMatch.specificity) {
          bestMatch = { uni, specificity };
        }
      }
    }
  }

  return bestMatch?.uni ?? null;
}

export function hashStudentRegNo(campusScope: string, rawRegNo: string): string {
  const secret = process.env.VERIFICATION_HMAC_SECRET;
  if (!secret) {
    throw new Error("VERIFICATION_HMAC_SECRET is not configured.");
  }

  const normalizedReg = rawRegNo.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  const normalizedScope = campusScope.trim().toLowerCase();
  return createHmac("sha256", secret)
    .update(`${normalizedScope}:${normalizedReg}`)
    .digest("hex");
}

function deriveInitialDisplayName(authUser: SessionAuthUser): string {
  const name = authUser.name?.trim() ?? "";
  if (name.length >= 2) return name.slice(0, 60);

  const emailLocal = (authUser.email ?? "student").split("@")[0] ?? "student";
  const cleaned = emailLocal.replace(/[._-]+/g, " ").trim();
  return (cleaned.length >= 2 ? cleaned : "UniMe Student").slice(0, 60);
}

/**
 * Ensures a `user_profiles` row exists for the authenticated user and automatically
 * verifies institutional Google Workspace accounts matching `universities.allowed_email_domains`.
 */
export async function ensureUserProfileAndAutoVerify(
  authUser: SessionAuthUser
): Promise<{ profile: UserProfile; autoVerifiedUniversity: University | null }> {
  const db = getDb();
  const [existing] = await db
    .select()
    .from(userProfiles)
    .where(eq(userProfiles.userId, authUser.id))
    .limit(1);

  let profile = existing;
  if (!profile) {
    const avatarSeed = randomBytes(8).toString("hex");
    const [inserted] = await db
      .insert(userProfiles)
      .values({
        userId: authUser.id,
        displayName: deriveInitialDisplayName(authUser),
        avatarUrl: authUser.image ?? null,
        avatarSeed,
      })
      .onConflictDoNothing({ target: userProfiles.userId })
      .returning();

    if (inserted) {
      profile = inserted;
    } else {
      const [reloaded] = await db
        .select()
        .from(userProfiles)
        .where(eq(userProfiles.userId, authUser.id))
        .limit(1);
      profile = reloaded;
    }
  }

  let autoVerifiedUniversity: University | null = null;
  profile = await refreshAccountStatus(profile);

  if (
    profile.accountStatus === "active" &&
    profile.verificationStatus !== "verified" &&
    authUser.email &&
    authUser.emailVerified
  ) {
    // Confirm the user actually authenticated via Google OAuth
    const [googleAccount] = await db
      .select({ id: account.id })
      .from(account)
      .where(
        and(eq(account.userId, authUser.id), eq(account.providerId, "google"), sql`not exists (
          select 1 from user_moderation_events
          where target_user_id = ${authUser.id} and action = 'verification_revoked'
        )`)
      )
      .limit(1);

    if (googleAccount) {
      const matchedUni = await matchUniversityByEmail(authUser.email);
      if (matchedUni) {
        const normalizedEmail = authUser.email.trim().toLowerCase();
        const now = new Date();

        const updated = await withTransaction(async (tx) => {
          const [enabled] = await tx.select({ id: universities.id }).from(universities).where(and(
            eq(universities.id, matchedUni.id), eq(universities.isActive, true),
            sql`exists (select 1 from unnest(${universities.allowedEmailDomains}) as d(domain)
              where split_part(${normalizedEmail}, '@', 2) = lower(trim(d.domain)) or
              ends_with(split_part(${normalizedEmail}, '@', 2), '.' || lower(trim(d.domain))) )`,
          )).for("share");
          if (!enabled) return;
          const [current] = await tx.select().from(userProfiles)
            .where(eq(userProfiles.userId, authUser.id)).for("update");
          if (!current || current.accountStatus !== "active" || current.verificationStatus === "verified") return;
          const [revocation] = await tx.select({ id: userModerationEvents.id }).from(userModerationEvents)
            .where(and(eq(userModerationEvents.targetUserId, authUser.id), eq(userModerationEvents.action, "verification_revoked"))).limit(1);
          if (revocation) return;
          const [claimed] = await tx.insert(studentVerifications).values({
              userId: authUser.id,
              universityId: matchedUni.id,
              method: "google_uni_domain",
              status: "approved",
              uniEmail: normalizedEmail,
              reviewedAt: now,
          }).onConflictDoNothing().returning({ id: studentVerifications.id });
          if (!claimed) {
            const [previous] = await tx.select({ userId: studentVerifications.userId }).from(studentVerifications)
              .where(and(eq(studentVerifications.status, "approved"), sql`lower(${studentVerifications.uniEmail}) = ${normalizedEmail}`))
              .limit(1);
            if (previous?.userId !== authUser.id) return;
          }
          const [result] = await tx
            .update(userProfiles)
            .set({
              universityId: current.universityId ?? matchedUni.id,
              customUniversityName: current.universityId ? current.customUniversityName : null,
              verificationStatus: "verified",
              verifiedAt: now,
            })
            .where(eq(userProfiles.userId, authUser.id))
            .returning();
          return result;
        });
        if (updated) {
          profile = updated;
          autoVerifiedUniversity = matchedUni;
        }
      }
    }
  }

  return { profile, autoVerifiedUniversity };
}
