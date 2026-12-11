"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useId, useState } from "react";
import { authClient } from "@/lib/auth/client";

const DISMISS_KEY = "unime-signin-nudge-dismissed-at";
const DISMISS_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const TIME_TRIGGER_MS = 8000;
const MIN_SCROLL_GRACE_MS = 3500;
const SCROLL_TRIGGER_RATIO = 0.32;

const EXCLUDED_PREFIXES = [
  "/login",
  "/onboarding",
  "/settings",
  "/admin",
  "/auth",
  "/chat",
  "/ai",
];

function isExcludedPath(pathname: string | null): boolean {
  if (!pathname) return true;
  return EXCLUDED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

function wasRecentlyDismissed(): boolean {
  try {
    const raw = localStorage.getItem(DISMISS_KEY);
    if (!raw) return false;
    const ts = Number(raw);
    if (!Number.isFinite(ts)) return false;
    return Date.now() - ts < DISMISS_TTL_MS;
  } catch {
    return false;
  }
}

function recordDismissal(): void {
  try {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
  } catch {
    /* storage unavailable */
  }
}

function GhostMascot() {
  const gradId = useId();
  return (
    <svg
      className="signin-nudge__ghost"
      viewBox="0 0 120 140"
      role="img"
      aria-label="UniMe ghost mascot waving"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4ADE9F" />
          <stop offset="1" stopColor="#10A56F" />
        </linearGradient>
      </defs>
      <ellipse
        cx="60"
        cy="136"
        rx="34"
        ry="5"
        fill="#000"
        opacity="0.28"
        className="signin-nudge__ghost-shadow"
      />
      <path
        d="M60 6C32 6 14 28 14 56V118Q22 126 30 118Q40 110 50 118Q60 126 70 118Q80 110 90 118Q98 126 106 118V56C106 28 88 6 60 6Z"
        fill={`url(#${gradId})`}
      />
      <path
        d="M30 30Q40 12 58 10"
        stroke="#fff"
        strokeOpacity="0.35"
        strokeWidth="5"
        strokeLinecap="round"
        fill="none"
      />
      <circle
        cx="44"
        cy="60"
        r="14"
        fill="#0B1F1A"
        stroke="#0B1F1A"
        strokeWidth="4"
      />
      <circle
        cx="76"
        cy="60"
        r="14"
        fill="#0B1F1A"
        stroke="#0B1F1A"
        strokeWidth="4"
      />
      <path
        d="M58 58Q60 55 62 58"
        stroke="#0B1F1A"
        strokeWidth="4"
        fill="none"
        strokeLinecap="round"
      />
      <g className="signin-nudge__ghost-eyes">
        <circle cx="47" cy="58" r="5" fill="#EDF6F2" />
        <circle cx="79" cy="58" r="5" fill="#EDF6F2" />
      </g>
      <path
        d="M50 82Q60 92 70 82"
        stroke="#0B1F1A"
        strokeWidth="3.5"
        strokeLinecap="round"
        fill="none"
      />
      <g className="signin-nudge__ghost-wave">
        <path
          d="M104 84Q120 78 118 62"
          stroke="#10A56F"
          strokeWidth="9"
          strokeLinecap="round"
          fill="none"
        />
        <circle cx="118" cy="58" r="8" fill="#4ADE9F" />
      </g>
    </svg>
  );
}

export default function GhostSignInNudge() {
  const pathname = usePathname();
  const { data: session, isPending } = authClient.useSession();
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  const eligible = !isPending && !session?.user && !isExcludedPath(pathname);

  const dismiss = useCallback(() => {
    setVisible(false);
    setDismissed(true);
    recordDismissal();
  }, []);

  // Lock background scroll & coordinate with CornerBot while dialog is open.
  useEffect(() => {
    if (!visible || !eligible || dismissed) {
      delete document.documentElement.dataset.signinNudge;
      return;
    }

    document.documentElement.dataset.signinNudge = "open";
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";

    return () => {
      delete document.documentElement.dataset.signinNudge;
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
    };
  }, [visible, eligible, dismissed]);

  // Trigger after 8s OR 32% scroll (after a 3.5s grace period for clean LCP).
  useEffect(() => {
    if (!eligible || dismissed || visible) return;
    if (wasRecentlyDismissed()) {
      setDismissed(true);
      return;
    }

    const mountedAt = Date.now();
    let shown = false;

    const reveal = () => {
      if (shown) return;
      shown = true;
      setVisible(true);
    };

    const timer = setTimeout(reveal, TIME_TRIGGER_MS);

    const onScroll = () => {
      if (Date.now() - mountedAt < MIN_SCROLL_GRACE_MS) return;
      const maxScroll =
        document.documentElement.scrollHeight - window.innerHeight;
      if (maxScroll <= 0) return;
      if (window.scrollY / maxScroll >= SCROLL_TRIGGER_RATIO) {
        clearTimeout(timer);
        reveal();
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
    };
  }, [eligible, dismissed, visible]);

  // Allow Escape key to dismiss cleanly.
  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") dismiss();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [visible, dismiss]);

  if (!eligible || dismissed || !visible) return null;

  const safeNext =
    pathname && pathname.startsWith("/") && !pathname.startsWith("//")
      ? pathname
      : "/";
  const loginHref =
    safeNext === "/" ? "/login" : `/login?next=${encodeURIComponent(safeNext)}`;
  const signupHref =
    safeNext === "/"
      ? "/login?mode=signup"
      : `/login?mode=signup&next=${encodeURIComponent(safeNext)}`;

  const isMarketplace = pathname?.startsWith("/marketplace");
  const bodyCopy = isMarketplace
    ? "Log in to chat with UniMe AI, join verified Campus Chat, and be first for Campus Buy & Sell."
    : "Log in to chat with UniMe AI and be first to try new features.";

  return (
    <div className="signin-nudge__root">
      <div
        className="signin-nudge__backdrop"
        onClick={dismiss}
        aria-hidden="true"
      />
      <div
        className="signin-nudge__stage"
        onClick={(event) => {
          if (event.target === event.currentTarget) dismiss();
        }}
      >
        <div
          className="signin-nudge"
          role="dialog"
          aria-modal="true"
          aria-labelledby="signin-nudge-title"
        >
          <div
            className="signin-nudge__card lg-glass"
            data-glass=""
            data-lg-refraction="24"
            data-lg-bezel="24"
            data-lg-blur="3"
          >
            <div className="signin-nudge__ghost-wrap" aria-hidden="true">
              <GhostMascot />
            </div>

            <div className="signin-nudge__speech" aria-hidden="true">
              Psst, over here!
            </div>

            <button
              type="button"
              className="signin-nudge__close"
              onClick={dismiss}
              aria-label="Dismiss sign-in prompt"
            >
              ×
            </button>

            <p id="signin-nudge-title" className="signin-nudge__title">
              Hey, are you signed in?
            </p>
            <p className="signin-nudge__body">{bodyCopy}</p>

            <div className="signin-nudge__actions">
              <Link
                href={loginHref}
                className="signin-nudge__btn signin-nudge__btn--primary"
                onClick={() => setVisible(false)}
              >
                Sign in
              </Link>
              <Link
                href={signupHref}
                className="signin-nudge__btn signin-nudge__btn--secondary"
                onClick={() => setVisible(false)}
              >
                Create account
              </Link>
            </div>

            <button
              type="button"
              className="signin-nudge__later"
              onClick={dismiss}
            >
              Maybe later
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
