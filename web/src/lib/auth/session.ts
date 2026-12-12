import { desc, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import {
  studentVerifications,
  universities,
  type StudentVerification,
  type University,
  type UserProfile,
} from "@/db/schema";
import { authStepPath } from "@/lib/auth/return-path";
import { getAuth, isAuthConfigured } from "@/lib/auth/auth";
import {
  ensureUserProfileAndAutoVerify,
  type SessionAuthUser,
} from "@/lib/auth/verification";

export type AuthenticatedContext = {
  user: SessionAuthUser;
  profile: UserProfile;
  latestVerification: StudentVerification | null;
  activeUniversities: University[];
};

export async function getServerSessionUser(): Promise<SessionAuthUser | null> {
  if (!isAuthConfigured()) return null;
  const session = await getAuth().api.getSession({
    headers: await headers(),
  });
  return session?.user ?? null;
}

export async function getOptionalAuthenticatedContext(): Promise<{
  user: SessionAuthUser;
  profile: UserProfile;
} | null> {
  if (!isAuthConfigured()) return null;
  const session = await getAuth().api.getSession({
    headers: await headers(),
  });
  if (!session?.user) return null;
  const { profile } = await ensureUserProfileAndAutoVerify(session.user);
  if (profile.accountStatus === "suspended" || profile.accountStatus === "deleted") {
    return null;
  }
  return { user: session.user, profile };
}

export async function requireAuthenticatedContext(
  nextPath: string | null = null
): Promise<AuthenticatedContext> {
  if (!isAuthConfigured()) {
    redirect(authStepPath("/login", nextPath, "auth_unconfigured"));
  }

  const reqHeaders = await headers();
  const session = await getAuth().api.getSession({
    headers: reqHeaders,
  });

  if (!session?.user) {
    redirect(authStepPath("/login", nextPath));
  }

  const { profile } = await ensureUserProfileAndAutoVerify(session.user);

  if (
    profile.accountStatus === "suspended" ||
    profile.accountStatus === "deleted"
  ) {
    redirect(authStepPath("/login", nextPath, "account_unavailable"));
  }

  const db = getDb();
  const [latestVerificationRows, activeUniversities] = await Promise.all([
    db
      .select()
      .from(studentVerifications)
      .where(eq(studentVerifications.userId, session.user.id))
      .orderBy(desc(studentVerifications.createdAt))
      .limit(1),
    db
      .select()
      .from(universities)
      .where(eq(universities.isActive, true))
      .orderBy(universities.name),
  ]);

  return {
    user: session.user,
    profile,
    latestVerification: latestVerificationRows[0] ?? null,
    activeUniversities,
  };
}
