"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Check, Eye, EyeOff, X } from "lucide-react";
import AuthSplitShell from "@/components/AuthSplitShell";
import { authClient } from "@/lib/auth/client";
import { placeholders } from "@/lib/placeholders";

type EmailMode = "signin" | "signup";

type LoginFormProps = {
  configured: boolean;
  nextPath: string | null;
  initialError?: string;
  initialEmailMode?: EmailMode | null;
};

const ERROR_MESSAGES: Record<string, string> = {
  auth_unconfigured: "Student sign-in is being configured. Check back shortly.",
  session_missing: "Could not start your session. Please try again.",
  account_unavailable:
    "This account is currently unavailable. Contact UniMe support if needed.",
  profile_sync_failed:
    "We signed you in, but could not load your profile. Please retry.",
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginForm({
  configured,
  nextPath,
  initialError,
  initialEmailMode = null,
}: LoginFormProps) {
  const [mode, setMode] = useState<EmailMode>(initialEmailMode ?? "signin");
  const [googleLoading, setGoogleLoading] = useState(false);
  const [emailLoading, setEmailLoading] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [agreedTerms, setAgreedTerms] = useState(true);
  const [touched, setTouched] = useState({
    name: false,
    email: false,
    password: false,
  });
  const [error, setError] = useState<string | null>(
    initialError
      ? ERROR_MESSAGES[initialError] ?? "Sign-in failed. Please try again."
      : null
  );

  const busy = googleLoading || emailLoading;

  const isNameValid = name.trim().length >= 2;
  const isEmailValid = EMAIL_RE.test(email.trim());
  const isPasswordValid = password.length >= 8;

  const buildPostLoginUrl = () => {
    const postLoginUrl = new URL("/auth/post-login", window.location.origin);
    if (nextPath) {
      postLoginUrl.searchParams.set("next", nextPath);
    }
    return postLoginUrl.toString();
  };

  const switchMode = (nextMode: EmailMode) => {
    if (busy || nextMode === mode) return;
    setMode(nextMode);
    setError(null);
    setTouched({ name: false, email: false, password: false });
  };

  const handleGoogleSignIn = async () => {
    if (!configured || busy) return;
    setError(null);
    setGoogleLoading(true);
    try {
      const res = await authClient.signIn.social({
        provider: "google",
        callbackURL: buildPostLoginUrl(),
      });

      if (res?.error) {
        setError(res.error.message ?? "Could not start Google sign-in.");
        setGoogleLoading(false);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not start Google sign-in."
      );
      setGoogleLoading(false);
    }
  };

  const handleEmailSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!configured || busy) return;
    setError(null);
    setTouched({ name: true, email: true, password: true });

    const trimmedEmail = email.trim().toLowerCase();
    const trimmedName = name.trim();

    if (mode === "signup" && trimmedName.length < 2) {
      setError("Enter your full name (at least 2 characters).");
      return;
    }
    if (!EMAIL_RE.test(trimmedEmail)) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (mode === "signup" && !agreedTerms) {
      setError("Please accept the Terms and Privacy Policy to continue.");
      return;
    }

    setEmailLoading(true);
    try {
      const postLogin = buildPostLoginUrl();
      const res =
        mode === "signup"
          ? await authClient.signUp.email({
              name: trimmedName,
              email: trimmedEmail,
              password,
              callbackURL: postLogin,
            })
          : await authClient.signIn.email({
              email: trimmedEmail,
              password,
              callbackURL: postLogin,
            });

      if (res?.error) {
        setError(
          res.error.message ??
            (mode === "signup"
              ? "Could not create your account. Please check your details."
              : "Invalid email or password.")
        );
        setEmailLoading(false);
        return;
      }

      window.location.assign(postLogin);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Authentication failed. Please try again."
      );
      setEmailLoading(false);
    }
  };

  const emailFieldState =
    email.length > 0 && isEmailValid
      ? "valid"
      : touched.email
        ? "invalid"
        : "idle";

  const passwordFieldState =
    password.length > 0 && isPasswordValid
      ? "valid"
      : touched.password
        ? "invalid"
        : "idle";

  const nameFieldState =
    name.trim().length > 0 && isNameValid
      ? "valid"
      : touched.name
        ? "invalid"
        : "idle";

  return (
    <AuthSplitShell
      activeStage={1}
      completedStages={[]}
      showStages={mode === "signup"}
      badgeText={mode === "signup" ? "Join UniMe" : "Student Access"}
      headline={mode === "signup" ? "Start your Journey" : "Welcome back"}
      subheadline={
        mode === "signup"
          ? "Follow these simple steps to set up your student account."
          : "Sign in for UniMe AI study help, verified Campus Chat, and tech prices."
      }
    >
      <div className="auth-pane-inner">
        <div className="auth-form-head">
          <p className="eyebrow">
            {mode === "signup"
              ? "Step 1 of 3 · Create account"
              : "Welcome back · UniMe"}
          </p>
          <h1 className="auth-form-title">
            {mode === "signup" ? "Welcome to UniMe!" : "Sign in to UniMe"}
          </h1>
        </div>

        <div
          className="auth-tabs"
          role="tablist"
          aria-label="Authentication mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signup"}
            className="auth-tab"
            data-active={mode === "signup"}
            onClick={() => switchMode("signup")}
            disabled={busy}
          >
            SIGN UP
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signin"}
            className="auth-tab"
            data-active={mode === "signin"}
            onClick={() => switchMode("signin")}
            disabled={busy}
          >
            LOG IN
          </button>
        </div>

        {!configured && (
          <div className="account-alert account-alert--warn" role="status">
            Sign-in environment variables are not configured in this environment yet.
          </div>
        )}

        {error && (
          <div className="account-alert account-alert--error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleEmailSubmit} className="auth-form" noValidate>
          {mode === "signup" && (
            <label className="auth-field" data-state={nameFieldState}>
              <span className="auth-field__label">Full name</span>
              <div className="auth-field__row">
                <input
                  type="text"
                  name="name"
                  required
                  minLength={2}
                  maxLength={60}
                  autoComplete="name"
                  placeholder={placeholders.fullName}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onBlur={() => setTouched((prev) => ({ ...prev, name: true }))}
                  disabled={busy}
                />
                {nameFieldState !== "idle" && (
                  <span
                    className={`auth-field__badge auth-field__badge--${
                      nameFieldState === "valid" ? "ok" : "bad"
                    }`}
                    aria-hidden="true"
                  >
                    {nameFieldState === "valid" ? (
                      <Check size={12} strokeWidth={3} />
                    ) : (
                      <X size={12} strokeWidth={3} />
                    )}
                  </span>
                )}
              </div>
            </label>
          )}

          <label className="auth-field" data-state={emailFieldState}>
            <span className="auth-field__label">Email address</span>
            <div className="auth-field__row">
              <input
                type="email"
                name="email"
                required
                maxLength={160}
                autoComplete="email"
                placeholder={placeholders.email}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onBlur={() => setTouched((prev) => ({ ...prev, email: true }))}
                disabled={busy}
              />
              {emailFieldState !== "idle" && (
                <span
                  className={`auth-field__badge auth-field__badge--${
                    emailFieldState === "valid" ? "ok" : "bad"
                  }`}
                  aria-hidden="true"
                >
                  {emailFieldState === "valid" ? (
                    <Check size={12} strokeWidth={3} />
                  ) : (
                    <X size={12} strokeWidth={3} />
                  )}
                </span>
              )}
            </div>
          </label>

          <label className="auth-field" data-state={passwordFieldState}>
            <span className="auth-field__label">
              {mode === "signup"
                ? "Password (8 characters or more)"
                : "Password"}
            </span>
            <div className="auth-field__row">
              <input
                type={showPassword ? "text" : "password"}
                name="password"
                required
                minLength={8}
                maxLength={128}
                autoComplete={
                  mode === "signup" ? "new-password" : "current-password"
                }
                placeholder={mode === "signup" ? placeholders.newPassword : placeholders.password}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onBlur={() =>
                  setTouched((prev) => ({ ...prev, password: true }))
                }
                disabled={busy}
              />
              <button
                type="button"
                className="auth-field__eye"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                tabIndex={-1}
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
              {passwordFieldState !== "idle" && (
                <span
                  className={`auth-field__badge auth-field__badge--${
                    passwordFieldState === "valid" ? "ok" : "bad"
                  }`}
                  aria-hidden="true"
                >
                  {passwordFieldState === "valid" ? (
                    <Check size={12} strokeWidth={3} />
                  ) : (
                    <X size={12} strokeWidth={3} />
                  )}
                </span>
              )}
            </div>
          </label>

          {mode === "signup" && (
            <label className="auth-terms">
              <input
                type="checkbox"
                checked={agreedTerms}
                onChange={(e) => setAgreedTerms(e.target.checked)}
                disabled={busy}
              />
              <span>
                I agree to the <Link href="/terms">Terms</Link> and{" "}
                <Link href="/privacy">Privacy Policy</Link>.
              </span>
            </label>
          )}

          <button
            type="submit"
            className="btn btn--primary auth-submit"
            disabled={!configured || busy}
          >
            {emailLoading
              ? mode === "signup"
                ? "Creating account…"
                : "Logging in…"
              : mode === "signup"
                ? "Continue"
                : "Log in"}
          </button>
        </form>

        <div className="account-divider">or</div>

        <button
          type="button"
          className="auth-google-btn"
          disabled={!configured || busy}
          onClick={handleGoogleSignIn}
        >
          <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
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
          {googleLoading ? "Redirecting to Google…" : "Continue with Google"}
        </button>

        <p className="auth-footnote">
          {mode === "signup"
            ? "University Google accounts verify automatically. Personal emails verify in Step 3."
            : "Sign in with your UniMe email or linked Google account."}
        </p>
      </div>
    </AuthSplitShell>
  );
}
