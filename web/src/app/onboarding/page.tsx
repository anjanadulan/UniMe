import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AccountShell from "@/components/AccountShell";
import { requireAuthenticatedContext } from "@/lib/auth/session";
import { isRequiredProfileComplete } from "@/lib/validators/profile";
import OnboardingForm from "./OnboardingForm";

export const metadata: Metadata = {
  title: "Complete your profile — UniMe",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const { profile, activeUniversities } = await requireAuthenticatedContext();

  if (profile.onboardingCompletedAt && isRequiredProfileComplete(profile)) {
    redirect("/settings/profile");
  }

  return (
    <AccountShell profile={profile}>
      <OnboardingForm profile={profile} universities={activeUniversities} />
    </AccountShell>
  );
}
