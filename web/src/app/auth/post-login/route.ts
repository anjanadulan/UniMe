import { NextResponse, type NextRequest } from "next/server";
import { getAuth, isAuthConfigured } from "@/lib/auth/auth";
import { authStepPath, internalReturnPath } from "@/lib/auth/return-path";
import { ensureUserProfileAndAutoVerify } from "@/lib/auth/verification";
import { isRequiredProfileComplete } from "@/lib/validators/profile";

export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const nextPath = internalReturnPath(request.nextUrl.searchParams.get("next"));
  const loginError = (error: string) =>
    NextResponse.redirect(new URL(authStepPath("/login", nextPath, error), origin));

  if (!isAuthConfigured()) {
    return loginError("auth_unconfigured");
  }

  const auth = getAuth();
  const session = await auth.api.getSession({
    headers: request.headers,
  });

  if (!session?.user) {
    return loginError("session_missing");
  }

  try {
    const { profile } = await ensureUserProfileAndAutoVerify(session.user);

    if (
      profile.accountStatus === "suspended" ||
      profile.accountStatus === "deleted"
    ) {
      await auth.api.signOut({ headers: request.headers });
      return loginError("account_unavailable");
    }

    if (!profile.onboardingCompletedAt || !isRequiredProfileComplete(profile)) {
      return NextResponse.redirect(new URL(authStepPath("/onboarding", nextPath), origin));
    }

    return NextResponse.redirect(new URL(nextPath ?? "/settings/profile", origin));
  } catch (err) {
    console.error("Failed to bootstrap profile after Google sign-in:", err);
    return loginError("profile_sync_failed");
  }
}
