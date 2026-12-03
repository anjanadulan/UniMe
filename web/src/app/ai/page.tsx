import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Link from "next/link";
import { redirect } from "next/navigation";
import AccountShell from "@/components/AccountShell";
import { requireAuthenticatedContext } from "@/lib/auth/session";
import { loadUserEffectiveAiState } from "@/lib/ai/settings";
import { canAccessCampusChat } from "@/lib/chat/access";
import "@/styles/fluid-ui.css";
import "@/styles/chat-elderbough.css";
import AiChatClient from "./AiChatClient";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter-ff",
  display: "swap",
});

export const metadata: Metadata = {
  title: "UniMe AI — Study & Campus Assistant",
  description:
    "Private local-first AI assistant for verified UniMe university students.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AiAssistantPage() {
  const { user, profile } = await requireAuthenticatedContext();

  if (!profile.onboardingCompletedAt) {
    redirect("/onboarding");
  }

  if (!canAccessCampusChat(profile)) {
    const isPending = profile.verificationStatus === "pending";

    return (
      <AccountShell profile={profile}>
        <div className="account-card account-card--narrow">
          <p className="eyebrow">Campus trust · Verified only</p>
          <h1 className="account-title account-title--sm">
            {isPending
              ? "Verification pending review"
              : "Verify your student status to use UniMe AI"}
          </h1>
          <p className="account-lead">
            {isPending
              ? "Your student ID submission is in the moderator queue. UniMe AI unlocks automatically once your verification is approved."
              : "UniMe AI is available exclusively to verified Sri Lankan university students. Your AI chats stay stored locally on your own device."}
          </p>

          <div
            className={`account-alert ${
              isPending ? "account-alert--warn" : "account-alert--ok"
            }`}
          >
            {isPending
              ? "Status: Verification pending · Your ID photo will be deleted automatically after review."
              : "Verify instantly with your university Google email or upload your student ID card in profile settings."}
          </div>

          <div className="account-form__actions">
            <Link
              className="btn btn--primary"
              href="/settings/profile#verification-h"
            >
              {isPending ? "View verification status" : "Verify student status"}
            </Link>
            <Link className="account-nav-link" href="/">
              Back home
            </Link>
          </div>
        </div>
      </AccountShell>
    );
  }

  const aiState = await loadUserEffectiveAiState(user.id);

  return (
    <div className={inter.variable}>
      <AiChatClient
        currentUser={{
          userId: user.id,
          displayName: profile.displayName,
          handle: profile.handle,
          avatarUrl: profile.avatarUrl,
          avatarSeed: profile.avatarSeed,
          role: profile.role,
          accountStatus: profile.accountStatus,
        }}
        aiConfigured={Boolean(process.env.GEMINI_API_KEY) && aiState.settings.enabled}
        dailyLimit={aiState.limit}
      />
    </div>
  );
}
