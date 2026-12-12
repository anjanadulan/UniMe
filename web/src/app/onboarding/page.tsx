import type { Metadata } from "next";
import { redirect } from "next/navigation";
import "@/styles/fluid-ui.css";
import { internalReturnPath } from "@/lib/auth/return-path";
import { requireAuthenticatedContext } from "@/lib/auth/session";
import { isRequiredProfileComplete } from "@/lib/validators/profile";
import OnboardingForm from "./OnboardingForm";

export const metadata: Metadata = {
  title: "Complete your profile — UniMe",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const nextPath = internalReturnPath((await searchParams).next);
  const { profile, activeUniversities } = await requireAuthenticatedContext(nextPath);

  if (profile.onboardingCompletedAt && isRequiredProfileComplete(profile)) {
    redirect(nextPath ?? "/");
  }

  return (
    <OnboardingForm
      profile={profile}
      universities={activeUniversities}
      nextPath={nextPath ?? "/?welcome=1"}
    />
  );
}
