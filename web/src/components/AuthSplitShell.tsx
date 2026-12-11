"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  Code2,
  GraduationCap,
  Moon,
  Sparkles,
  Sun,
} from "lucide-react";
import Brand from "@/components/Brand";
import { LiquidLens } from "@/lib/liquid-lens";

export type AuthStageNumber = 1 | 2 | 3;

type AuthSplitShellProps = {
  activeStage: AuthStageNumber;
  completedStages?: AuthStageNumber[];
  showStages?: boolean;
  badgeText?: string;
  headline?: string;
  subheadline?: string;
  onStageClick?: (stage: AuthStageNumber) => void;
  children: React.ReactNode;
};

const STAGES: Array<{ num: AuthStageNumber; label: string }> = [
  { num: 1, label: "Register your account" },
  { num: 2, label: "Set up your profile" },
  { num: 3, label: "Verify student status" },
];

export function CampusGhostMascot({
  size = "lg",
}: {
  size?: "sm" | "lg";
}) {
  return (
    <svg
      className={`auth-ghost-svg${size === "sm" ? " auth-ghost-svg--sm" : ""}`}
      viewBox="0 0 148 156"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id="auth-ghost-body"
          x1="26"
          y1="30"
          x2="112"
          y2="132"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#6ee7b7" />
          <stop offset="55%" stopColor="#34d399" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
        <linearGradient
          id="auth-cap-top"
          x1="36"
          y1="8"
          x2="108"
          y2="42"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#1f493e" />
          <stop offset="100%" stopColor="#071915" />
        </linearGradient>
      </defs>

      <ellipse
        className="auth-ghost-shadow"
        cx="72"
        cy="143"
        rx="32"
        ry="6.5"
        fill="rgba(5, 22, 18, 0.42)"
      />

      <g className="auth-ghost-body-group">
        <g className="auth-ghost-wave">
          <path
            d="M107 88c11-7 21-15 24-25 2.4-7-5.5-11.5-10.5-5.5-4.5 5.4-9.5 11.2-15.5 15.5"
            fill="url(#auth-ghost-body)"
          />
          <circle cx="127" cy="59" r="5.5" fill="#6ee7b7" />
        </g>

        <path
          d="M72 34c-23.5 0-40 16.5-40 41v43.5c0 4 4.4 6.4 7.7 4.2l8.3-5.6c2.2-1.5 5-1.5 7.2 0l8.4 5.7c2.3 1.5 5.3 1.5 7.6 0l8.5-5.7c2.2-1.5 5-1.5 7.2 0l8.3 5.6c3.3 2.2 7.8-.2 7.8-4.2V75c0-24.5-16.5-41-41-41Z"
          fill="url(#auth-ghost-body)"
        />

        <path
          d="M46 56c3.5-9.5 12-15.5 22-16.5"
          stroke="rgba(255,255,255,0.52)"
          strokeWidth="3.5"
          strokeLinecap="round"
        />

        <ellipse cx="52" cy="80" rx="5.5" ry="3.2" fill="rgba(255,255,255,0.34)" />
        <ellipse cx="92" cy="80" rx="5.5" ry="3.2" fill="rgba(255,255,255,0.34)" />

        <g className="auth-ghost-eyes">
          <ellipse cx="60" cy="70" rx="5.2" ry="6.6" fill="#051c17" />
          <ellipse cx="84" cy="70" rx="5.2" ry="6.6" fill="#051c17" />
          <circle cx="62" cy="67.5" r="2" fill="#ffffff" />
          <circle cx="86" cy="67.5" r="2" fill="#ffffff" />
        </g>

        <path
          d="M66.5 82.5c3.2 3.4 7.8 3.4 11 0"
          stroke="#051c17"
          strokeWidth="2.8"
          strokeLinecap="round"
        />

        <g transform="translate(0 -2) rotate(-5 72 34)">
          <path
            d="M52 30v9c0 3.8 9 6.8 20 6.8s20-3 20-6.8v-9"
            fill="#0a241d"
            stroke="#34d399"
            strokeWidth="1.4"
          />
          <polygon
            points="72,11 112,24 72,37 32,24"
            fill="url(#auth-cap-top)"
            stroke="#6ee7b7"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <circle cx="72" cy="24" r="2.8" fill="#34d399" />
          <g className="auth-cap-tassel">
            <path
              d="M72 24l30 8v15"
              stroke="#fbbf24"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <circle cx="102" cy="49" r="3" fill="#fbbf24" />
          </g>
        </g>
      </g>
    </svg>
  );
}

export default function AuthSplitShell({
  activeStage,
  completedStages = [],
  showStages = true,
  badgeText = "Sri Lankan Campus Hub",
  headline = "Start your Journey",
  subheadline = "Follow these simple steps to set up your UniMe student account.",
  onStageClick,
  children,
}: AuthSplitShellProps) {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const formPaneRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const cur =
      document.documentElement.dataset.theme === "dark" ? "dark" : "light";
    setTheme(cur);
  }, []);

  // Lock page scrolling on desktop during sign-in / sign-up / onboarding
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 861px) and (min-height: 600px)");
    const prevHtml = document.documentElement.style.overflow;
    const prevBody = document.body.style.overflow;

    const syncOverflow = () => {
      if (mq.matches) {
        document.documentElement.style.overflow = "hidden";
        document.body.style.overflow = "hidden";
      } else {
        document.documentElement.style.overflow = prevHtml;
        document.body.style.overflow = prevBody;
      }
    };

    syncOverflow();
    mq.addEventListener("change", syncOverflow);
    return () => {
      mq.removeEventListener("change", syncOverflow);
      document.documentElement.style.overflow = prevHtml;
      document.body.style.overflow = prevBody;
    };
  }, []);

  // Ensure LiquidLens displacement map + backdrop filter attach immediately on mount
  useEffect(() => {
    const el = formPaneRef.current;
    if (!el) return;
    LiquidLens.apply(el);
    const timer = setTimeout(() => LiquidLens.apply(el), 120);
    return () => clearTimeout(timer);
  }, [showStages, activeStage]);

  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      document.documentElement.dataset.tone = next;
      document
        .querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
        .forEach((m) => {
          m.content = next === "dark" ? "#081311" : "#fafcfb";
        });
      try {
        localStorage.setItem("unime-theme", next);
      } catch {
        /* storage unavailable */
      }
      return next;
    });
  };

  return (
    <div className="auth-stage auth-doodle-page">
      <div className="auth-split">
        {/* Left Animated Showcase & 3-Stage Stepper */}
        <aside className="auth-visual">
          <div className="auth-visual__orb auth-visual__orb--a" aria-hidden="true" />
          <div className="auth-visual__orb auth-visual__orb--b" aria-hidden="true" />

          <div className="auth-visual__top">
            <div className="auth-visual__brand-row">
              <Link href="/" className="auth-visual__brand" aria-label="UniMe home">
                <Brand />
              </Link>
              <Link href="/" className="auth-back-btn">
                <ArrowLeft size={13} aria-hidden="true" />
                <span>Home</span>
              </Link>
            </div>

            <button
              type="button"
              className="auth-theme-btn"
              onClick={toggleTheme}
              aria-label={
                theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
              }
              title={
                theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
              }
            >
              {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
            </button>
          </div>

          <div className="auth-visual__stage">
            <div className="auth-orbit auth-orbit--outer" aria-hidden="true" />
            <div className="auth-orbit auth-orbit--inner" aria-hidden="true" />

            <span className="auth-orbit-badge auth-orbit-badge--a" aria-hidden="true">
              <GraduationCap size={14} />
            </span>
            <span className="auth-orbit-badge auth-orbit-badge--b" aria-hidden="true">
              <Code2 size={14} />
            </span>
            <span className="auth-orbit-badge auth-orbit-badge--c" aria-hidden="true">
              <Sparkles size={14} />
            </span>

            <CampusGhostMascot />
          </div>

          <div className="auth-visual__bottom">
            <div className="auth-visual__intro">
              <span className="auth-visual__pill">{badgeText}</span>
              <h2 className="auth-visual__headline">{headline}</h2>
              <p className="auth-visual__sub">{subheadline}</p>
            </div>

            {showStages ? (
              <ol className="auth-stages" aria-label="Account setup stages">
                {STAGES.map((st) => {
                  const isDone = completedStages.includes(st.num);
                  const isActive = activeStage === st.num && !isDone;
                  const state = isDone ? "done" : isActive ? "active" : "upcoming";
                  const canClick =
                    Boolean(onStageClick) && (isDone || st.num <= activeStage);

                  return (
                    <li
                      key={st.num}
                      className={`auth-stage-card${
                        canClick ? " auth-stage-card--clickable" : ""
                      }`}
                      data-state={state}
                      onClick={canClick ? () => onStageClick?.(st.num) : undefined}
                    >
                      <span className="auth-stage-card__num" aria-hidden="true">
                        {isDone ? <Check size={12} strokeWidth={3} /> : st.num}
                      </span>
                      <span className="auth-stage-card__label">{st.label}</span>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <div className="auth-login-trust">
                <span>All Sri Lankan state &amp; private campuses</span>
                <span aria-hidden="true">·</span>
                <span>Zero spam</span>
              </div>
            )}
          </div>
        </aside>

        {/* Right Fixed-Frame Content Pane with LiquidLens Refraction */}
        <div
          ref={formPaneRef}
          className="auth-form-pane lg-glass"
          data-glass=""
          data-lg-refraction="32"
          data-lg-bezel="30"
          data-lg-blur="6"
          data-lg-saturation="1.9"
        >
          {children}
        </div>
      </div>
    </div>
  );
}
