import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AccountShell from "@/components/AccountShell";
import { requireAuthenticatedContext } from "@/lib/auth/session";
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

  return (
    <AccountShell profile={profile} pageClassName="auth-doodle-page profile-glass-page">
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
