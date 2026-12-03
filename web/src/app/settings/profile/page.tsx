import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { signOutAction } from "@/app/auth/actions";
import AccountShell from "@/components/AccountShell";
import { requireAuthenticatedContext } from "@/lib/auth/session";
import { canAccessCampusChat } from "@/lib/chat/access";
import ProfileSettingsClient from "./ProfileSettingsClient";

export const metadata: Metadata = {
  title: "Profile settings — UniMe",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

type ProfileSettingsPageProps = {
  searchParams: Promise<{ welcome?: string }>;
};

export default async function ProfileSettingsPage({
  searchParams,
}: ProfileSettingsPageProps) {
  const [{ user, profile, latestVerification, activeUniversities }, params] =
    await Promise.all([requireAuthenticatedContext(), searchParams]);

  if (!profile.onboardingCompletedAt) {
    redirect("/onboarding");
  }

  const isModerator = profile.role === "admin" || profile.role === "moderator";
  const canChat = canAccessCampusChat(profile);

  return (
    <AccountShell
      rightSlot={
        <>
          {canChat && (
            <Link className="account-nav-link" href="/chat">
              Campus Chat
            </Link>
          )}
          {isModerator && (
            <Link className="account-nav-link" href="/admin/verifications">
              Review queue
            </Link>
          )}
          {profile.handle && (
            <Link className="account-nav-link" href={`/u/${profile.handle}`}>
              @{profile.handle}
            </Link>
          )}
          <form action={signOutAction}>
            <button type="submit" className="account-nav-link">
              Sign out
            </button>
          </form>
        </>
      }
    >
      <ProfileSettingsClient
        email={user.email ?? ""}
        profile={profile}
        latestVerification={latestVerification}
        universities={activeUniversities}
        welcome={params.welcome === "1"}
      />
    </AccountShell>
  );
}
