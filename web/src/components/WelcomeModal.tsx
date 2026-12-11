"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowRight, Bot, ShieldCheck, ShoppingBag, X } from "lucide-react";
import { CampusGhostMascot } from "@/components/AuthSplitShell";

type WelcomeInfo = {
  displayName: string;
  verificationStatus?: "unverified" | "pending" | "verified" | "rejected";
};

export default function WelcomeModal() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [info, setInfo] = useState<WelcomeInfo | null>(null);

  const dismiss = useCallback(() => {
    setOpen(false);
  }, []);

  // Triggered on redirect back to `/?welcome=1` after onboarding finishes
  useEffect(() => {
    if (pathname !== "/" || typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("welcome") !== "1") return;

    url.searchParams.delete("welcome");
    window.history.replaceState({}, "", url.pathname + url.search + url.hash);

    let cancelled = false;
    fetch("/api/me/nav", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        const nav = data as {
          displayName?: string;
          verificationStatus?: WelcomeInfo["verificationStatus"];
        } | null;
        setInfo({
          displayName: nav?.displayName?.trim() || "Student",
          verificationStatus: nav?.verificationStatus,
        });
        setOpen(true);
      })
      .catch(() => {
        if (!cancelled) {
          setInfo({ displayName: "Student" });
          setOpen(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [pathname]);

  // Also allow in-page triggers (e.g. ProfileCompletionDrawer)
  useEffect(() => {
    const onWelcome = (event: Event) => {
      const detail = (event as CustomEvent<Partial<WelcomeInfo>>).detail;
      setInfo({
        displayName: detail?.displayName?.trim() || "Student",
        verificationStatus: detail?.verificationStatus,
      });
      setOpen(true);
    };
    window.addEventListener("unime:welcome", onWelcome);
    return () => window.removeEventListener("unime:welcome", onWelcome);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") dismiss();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, dismiss]);

  if (!open || !info) return null;

  const isVerified = info.verificationStatus === "verified";

  return (
    <div className="welcome-modal__root">
      <div
        className="welcome-modal__backdrop"
        onClick={dismiss}
        aria-hidden="true"
      />
      <div
        className="welcome-modal__stage"
        onClick={(e) => {
          if (e.target === e.currentTarget) dismiss();
        }}
      >
        <div
          className="welcome-modal__card lg-glass"
          data-glass=""
          data-lg-refraction="24"
          data-lg-bezel="24"
          data-lg-blur="3"
          role="dialog"
          aria-modal="true"
          aria-labelledby="welcome-modal-title"
        >
          <button
            type="button"
            className="welcome-modal__close"
            onClick={dismiss}
            aria-label="Close welcome message"
          >
            <X size={16} />
          </button>

          <div className="welcome-modal__mascot" aria-hidden="true">
            <CampusGhostMascot size="sm" />
          </div>

          <p className="eyebrow" style={{ justifyContent: "center" }}>
            All set · Campus profile ready
          </p>
          <h2 id="welcome-modal-title" className="welcome-modal__title">
            Welcome to UniMe, {info.displayName}!
          </h2>
          <p className="welcome-modal__body">
            {isVerified
              ? "Your Verified Student badge is active. Jump into UniMe AI, verified Campus Chat, and live tech prices."
              : "Your campus profile is live. Verify your student email anytime to unlock Campus Chat and Verified perks."}
          </p>

          <div className="welcome-modal__links">
            <Link
              href="/ai"
              className="welcome-modal__chip"
              onClick={dismiss}
            >
              <Bot size={14} aria-hidden="true" />
              <span>UniMe AI</span>
            </Link>
            <Link
              href="/marketplace"
              className="welcome-modal__chip"
              onClick={dismiss}
            >
              <ShoppingBag size={14} aria-hidden="true" />
              <span>Tech Prices</span>
            </Link>
            {!isVerified && (
              <Link
                href="/settings/profile"
                className="welcome-modal__chip welcome-modal__chip--accent"
                onClick={dismiss}
              >
                <ShieldCheck size={14} aria-hidden="true" />
                <span>Verify Student Mail</span>
              </Link>
            )}
          </div>

          <button
            type="button"
            className="btn btn--primary welcome-modal__cta"
            onClick={dismiss}
          >
            <span>Start exploring</span>
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
