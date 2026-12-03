import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getDb, isDatabaseConfigured } from "@/db";
import { userProfiles, type UserProfile } from "@/db/schema";
import { getAuth, isAuthConfigured } from "@/lib/auth/auth";
import { refreshAccountStatus } from "@/lib/auth/account-status";

export function isAdminRole(role: UserProfile["role"]): boolean {
  return role === "admin";
}

export function isModeratorRole(role: UserProfile["role"]): boolean {
  return role === "admin" || role === "moderator";
}

export function authIsReady() {
  return isAuthConfigured() && isDatabaseConfigured();
}

async function readIdentity(requestHeaders: Headers) {
  if (!authIsReady()) return null;
  const session = await getAuth().api.getSession({ headers: requestHeaders });
  if (!session?.user) return null;
  const [profile] = await getDb().select().from(userProfiles)
    .where(eq(userProfiles.userId, session.user.id)).limit(1);
  return { user: session.user, profile: profile ? await refreshAccountStatus(profile) : null };
}

export const getRequestIdentity = cache(async () => readIdentity(await headers()));

export async function getAdminContext(requestHeaders?: Headers) {
  const identity = requestHeaders ? await readIdentity(requestHeaders) : await getRequestIdentity();
  if (identity?.profile?.accountStatus !== "active" || !isAdminRole(identity.profile.role)) return null;
  return { user: identity.user, profile: identity.profile };
}

export async function requireAdminContext(nextPath = "/admin") {
  if (!authIsReady()) redirect("/login?error=auth_unconfigured");
  const identity = await getRequestIdentity();
  if (!identity) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  if (identity.profile?.accountStatus !== "active" || !isAdminRole(identity.profile.role)) {
    redirect("/settings/profile");
  }
  return { user: identity.user, profile: identity.profile };
}
