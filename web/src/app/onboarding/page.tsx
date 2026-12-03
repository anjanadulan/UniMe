import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AccountShell from "@/components/AccountShell";
import { signOutAction } from "@/app/auth/actions";
import { requireAuthenticatedContext } from "@/lib/auth/session";
import OnboardingForm from "./OnboardingForm";

export const metadata: Metadata = {
  title: "Complete your profile — UniMe",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const { profile, activeUniversities } = await requireAuthenticatedContext();

  if (profile.onboardingCompletedAt) {
    redirect("/settings/profile");
  }

  return (
    <AccountShell
      rightSlot={
        <form action={signOutAction}>
          <button type="submit" className="account-nav-link">
            Sign out
          </button>
        </form>
      }
    >
      <OnboardingForm profile={profile} universities={activeUniversities} />
    </AccountShell>
  );
}
