import type { UserProfile } from "@/db/schema";

export type ChatAccessProfile = Pick<
  UserProfile,
  "accountStatus" | "onboardingCompletedAt" | "verificationStatus" | "role"
>;

/**
 * Only verified students (plus active moderators/admins) may read or post in Campus Chat.
 */
export function canAccessCampusChat(profile: ChatAccessProfile): boolean {
  if (
    profile.accountStatus === "suspended" ||
    profile.accountStatus === "deleted"
  ) {
    return false;
  }

  if (!profile.onboardingCompletedAt) {
    return false;
  }

  if (profile.role === "admin" || profile.role === "moderator") {
    return true;
  }

  return profile.verificationStatus === "verified";
}
