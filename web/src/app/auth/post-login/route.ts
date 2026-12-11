import { NextResponse, type NextRequest } from "next/server";
import { getAuth, isAuthConfigured } from "@/lib/auth/auth";
import { ensureUserProfileAndAutoVerify } from "@/lib/auth/verification";
import { isRequiredProfileComplete } from "@/lib/validators/profile";

function sanitizeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/settings/profile";
  }
  return raw;
}

export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const nextPath = sanitizeNextPath(request.nextUrl.searchParams.get("next"));

  if (!isAuthConfigured()) {
    return NextResponse.redirect(`${origin}/login?error=auth_unconfigured`);
  }

  const auth = getAuth();
  const session = await auth.api.getSession({
    headers: request.headers,
  });

  if (!session?.user) {
    return NextResponse.redirect(`${origin}/login?error=session_missing`);
  }

  try {
    const { profile } = await ensureUserProfileAndAutoVerify(session.user);

    if (
      profile.accountStatus === "suspended" ||
      profile.accountStatus === "deleted"
    ) {
      await auth.api.signOut({ headers: request.headers });
      return NextResponse.redirect(`${origin}/login?error=account_unavailable`);
    }

    if (!profile.onboardingCompletedAt || !isRequiredProfileComplete(profile)) {
      return NextResponse.redirect(`${origin}/onboarding`);
    }

    return NextResponse.redirect(`${origin}${nextPath}`);
  } catch (err) {
    console.error("Failed to bootstrap profile after Google sign-in:", err);
    return NextResponse.redirect(`${origin}/login?error=profile_sync_failed`);
  }
}
