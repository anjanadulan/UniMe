"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth/client";

type LoginFormProps = {
  configured: boolean;
  nextPath: string;
  initialError?: string;
};

const ERROR_MESSAGES: Record<string, string> = {
  auth_unconfigured: "Student sign-in is being configured. Check back shortly.",
  session_missing: "Could not start your session. Please try again.",
  account_unavailable:
    "This account is currently unavailable. Contact UniMe support if needed.",
  profile_sync_failed:
    "We signed you in, but could not load your profile. Please retry.",
};

export default function LoginForm({
  configured,
  nextPath,
  initialError,
}: LoginFormProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(
    initialError
      ? ERROR_MESSAGES[initialError] ?? "Sign-in failed. Please try again."
      : null
  );

  const handleGoogleSignIn = async () => {
    if (!configured || loading) return;
    setError(null);
    setLoading(true);
    try {
      const postLoginUrl = new URL("/auth/post-login", window.location.origin);
      if (nextPath && nextPath !== "/settings/profile") {
        postLoginUrl.searchParams.set("next", nextPath);
      }

      const res = await authClient.signIn.social({
        provider: "google",
        callbackURL: postLoginUrl.toString(),
      });

      if (res?.error) {
        setError(res.error.message ?? "Could not start Google sign-in.");
        setLoading(false);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not start Google sign-in."
      );
      setLoading(false);
    }
  };

  return (
    <div className="account-card account-card--narrow">
      <p className="eyebrow">Student access · v0.2</p>
      <h1 className="account-title">Sign in to UniMe</h1>
      <p className="account-lead">
        Use your university Google account for instant student verification, or sign in with personal Gmail and verify later with your student ID.
      </p>

      {!configured && (
        <div className="account-alert account-alert--warn" role="status">
          Google sign-in environment variables are not configured in this environment yet.
        </div>
      )}

      {error && (
        <div className="account-alert account-alert--error" role="alert">
          {error}
        </div>
      )}

      <button
        type="button"
        className="btn btn--primary account-btn-full"
        disabled={!configured || loading}
        onClick={handleGoogleSignIn}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="currentColor"
            d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.9h5.5a4.7 4.7 0 0 1-2 3.1v2.6h3.3c1.9-1.8 3-4.4 3-7.6Z"
          />
          <path
            fill="currentColor"
            opacity="0.82"
            d="M12 22c2.7 0 5-.9 6.7-2.4l-3.3-2.6c-.9.6-2.1 1-3.4 1-2.6 0-4.9-1.8-5.7-4.2H2.9v2.7A10 10 0 0 0 12 22Z"
          />
          <path
            fill="currentColor"
            opacity="0.65"
            d="M6.3 13.8a6 6 0 0 1 0-3.6V7.5H2.9a10 10 0 0 0 0 9l3.4-2.7Z"
          />
          <path
            fill="currentColor"
            opacity="0.9"
            d="M12 6c1.5 0 2.8.5 3.9 1.5l2.9-2.9A10 10 0 0 0 2.9 7.5l3.4 2.7C7.1 7.8 9.4 6 12 6Z"
          />
        </svg>
        {loading ? "Redirecting to Google…" : "Continue with Google"}
      </button>

      <p className="account-footnote">
        Open to students across all state and private universities and higher-education institutes in Sri Lanka. No passwords required.
      </p>
    </div>
  );
}
