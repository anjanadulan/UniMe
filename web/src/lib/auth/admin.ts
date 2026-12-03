import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDb, isDatabaseConfigured } from "@/db";
import { userProfiles, type UserProfile } from "@/db/schema";
import { getAuth, isAuthConfigured } from "@/lib/auth/auth";
import type { SessionAuthUser } from "@/lib/auth/verification";

export type ModeratorContext = {
  user: SessionAuthUser;
  profile: UserProfile;
};

export function isAdminRole(role: UserProfile["role"]): boolean {
  return role === "admin";
}

export function isModeratorRole(role: UserProfile["role"]): boolean {
  return role === "admin" || role === "moderator";
}

/**
 * Checks whether the current request belongs to an active admin (not moderator/student).
 * Returns null instead of redirecting (for Route Handlers).
 */
export async function getAdminContext(
  requestHeaders?: Headers
): Promise<ModeratorContext | null> {
  const ctx = await getModeratorContext(requestHeaders);
  if (!ctx || !isAdminRole(ctx.profile.role)) return null;
  return ctx;
}

/**
 * Checks whether the current request belongs to an active moderator or admin.
 * Returns null instead of redirecting (for Route Handlers).
 */
export async function getModeratorContext(
  requestHeaders?: Headers
): Promise<ModeratorContext | null> {
  if (!isAuthConfigured() || !isDatabaseConfigured()) return null;

  const session = await getAuth().api.getSession({
    headers: requestHeaders ?? (await headers()),
  });

  if (!session?.user) return null;

  const db = getDb();
  const [profile] = await db
    .select()
    .from(userProfiles)
    .where(eq(userProfiles.userId, session.user.id))
    .limit(1);

  if (!profile) return null;
  if (profile.accountStatus !== "active") return null;
  if (!isModeratorRole(profile.role)) return null;

  return { user: session.user, profile };
}

/**
 * Requires an active moderator or admin session for Server Components and Server Actions.
 */
export async function requireModeratorContext(): Promise<ModeratorContext> {
  if (!isAuthConfigured() || !isDatabaseConfigured()) {
    redirect("/login?error=auth_unconfigured");
  }

  const session = await getAuth().api.getSession({
    headers: await headers(),
  });

  if (!session?.user) {
    redirect("/login?next=/admin/verifications");
  }

  const db = getDb();
  const [profile] = await db
    .select()
    .from(userProfiles)
    .where(eq(userProfiles.userId, session.user.id))
    .limit(1);

  if (!profile || profile.accountStatus !== "active" || !isModeratorRole(profile.role)) {
    redirect("/settings/profile");
  }

  return { user: session.user, profile };
}
