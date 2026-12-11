"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import { authClient } from "@/lib/auth/client";

type BotAvatarComponent = ComponentType<{
  type?: string;
  face?: string;
  state?: string;
  size?: number;
  color?: string;
  shading?: string;
  glasses?: string;
  depth?: number;
  roundness?: number;
  shadow?: number;
  highlight?: number;
  rim?: number;
  spread?: number;
  whirl?: number;
  theme?: string;
}>;

type PromptKind = "verify" | "pending" | "survey" | "whatsapp" | "share" | "status";

type BotPrompt = {
  id: string;
  text: string;
  cta: string;
  kind: PromptKind;
  href?: string;
  external?: boolean;
};

type CornerBotProps = {
  surveyUrl: string;
  whatsappUrl: string;
  siteUrl: string;
};

type VerificationStatus = "unverified" | "pending" | "verified" | "rejected";

type NavBotPayload = {
  verificationStatus?: VerificationStatus | null;
  profileIncomplete?: boolean;
};

const STORAGE_SURVEY = "unime-bot-survey-done";
const STORAGE_WA = "unime-bot-wa-done";
const STORAGE_SLEEP = "unime-bot-sleeping";

const EXCLUDED_PREFIXES = [
  "/login",
  "/onboarding",
  "/settings",
  "/ai",
  "/chat",
  "/admin",
  "/auth",
];

function isExcludedPath(pathname: string | null): boolean {
  if (!pathname) return true;
  return EXCLUDED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

function readFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

function writeFlag(key: string, val: boolean) {
  try {
    if (val) localStorage.setItem(key, "1");
    else localStorage.removeItem(key);
  } catch {
    /* storage unavailable */
  }
}

export default function CornerBot({ surveyUrl, whatsappUrl, siteUrl }: CornerBotProps) {
  const pathname = usePathname();
  const routeExcluded = isExcludedPath(pathname);
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const userId = session?.user?.id ?? null;

  const [authState, setAuthState] = useState<{
    signedIn: boolean;
    profileIncomplete: boolean;
    verificationStatus: VerificationStatus | null;
  }>({
    signedIn: false,
    profileIncomplete: false,
    verificationStatus: null,
  });

  const [mounted, setMounted] = useState(false);
  const [engaged, setEngaged] = useState(false);
  const [BotAvatarComp, setBotAvatarComp] = useState<BotAvatarComponent | null>(null);
  const [isDark, setIsDark] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [sleeping, setSleeping] = useState(false);
  const [working, setWorking] = useState(false);
  const [bubbleVisible, setBubbleVisible] = useState(false);
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [surveyDone, setSurveyDone] = useState(false);
  const [waDone, setWaDone] = useState(false);
  const [promptId, setPromptId] = useState<string>("survey-ask");

  const hoveredRef = useRef(false);
  const sleepingRef = useRef(false);
  const surveyDoneRef = useRef(false);
  const waDoneRef = useRef(false);
  const promptIdRef = useRef("survey-ask");
  const authStateRef = useRef(authState);
  const cycleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const workTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const needsVerification =
    authState.signedIn &&
    !authState.profileIncomplete &&
    (authState.verificationStatus === "unverified" ||
      authState.verificationStatus === "rejected");

  const verificationPending =
    authState.signedIn &&
    !authState.profileIncomplete &&
    authState.verificationStatus === "pending";

  const allPrompts = useMemo<BotPrompt[]>(() => {
    const prompts: BotPrompt[] = [
      {
        id: "verify-incognito",
        text: "Psst… still incognito? Verify your Student ID to unlock UniMe AI & Campus Chat!",
        cta: "Verify in 30s →",
        kind: "verify",
        href: "/settings/profile#verification-h",
      },
      {
        id: "verify-badge",
        text: "Unlock your green student badge! Quick campus email OTP or Student ID check",
        cta: "Get verified →",
        kind: "verify",
        href: "/settings/profile#verification-h",
      },
      {
        id: "verify-lounge",
        text: "UniMe AI & Campus Chat are waiting — flash your Student ID to get in!",
        cta: "Verify now →",
        kind: "verify",
        href: "/settings/profile#verification-h",
      },
      {
        id: "pending-review",
        text: "Student ID under review — verified badge incoming!",
        cta: "Check status →",
        kind: "pending",
        href: "/settings/profile#verification-h",
      },
      {
        id: "survey-ask",
        text: "Did you finish the survey?",
        cta: "Vote (~3 min) ↗",
        kind: "survey",
        href: surveyUrl,
        external: true,
      },
      {
        id: "whatsapp-join",
        text: "Join our WhatsApp channel?",
        cta: "Follow updates ↗",
        kind: "whatsapp",
        href: whatsappUrl,
        external: true,
      },
      {
        id: "survey-pick",
        text: "Pick which service launches first",
        cta: "Take survey ↗",
        kind: "survey",
        href: surveyUrl,
        external: true,
      },
      {
        id: "whatsapp-pilot",
        text: "Get pilot alerts on WhatsApp",
        cta: "Join channel ↗",
        kind: "whatsapp",
        href: whatsappUrl,
        external: true,
      },
      {
        id: "share-friends",
        text: "Share UniMe with batchmates?",
        cta: "Copy link",
        kind: "share",
      },
    ];

    if (pathname === "/") {
      prompts.push({
        id: "status-check",
        text: "Wondering when pilot opens?",
        cta: "Read status ↓",
        kind: "status",
        href: "#status",
      });
    } else {
      prompts.push({
        id: "marketplace-hub",
        text: "Comparing Sri Lankan tech prices?",
        cta: "Browse marketplace →",
        kind: "status",
        href: "/marketplace",
      });
    }

    return prompts;
  }, [surveyUrl, whatsappUrl, pathname]);

  useEffect(() => {
    authStateRef.current = authState;
  }, [authState]);

  // Fetch /api/me/nav when signed in so the ghost reacts to incomplete / unverified state.
  useEffect(() => {
    if (sessionPending) return;
    if (!userId) {
      setAuthState({
        signedIn: false,
        profileIncomplete: false,
        verificationStatus: null,
      });
      return;
    }

    let active = true;
    let abort = new AbortController();

    const loadStatus = () => {
      abort.abort();
      abort = new AbortController();
      fetch("/api/me/nav", { cache: "no-store", signal: abort.signal })
        .then((res) => (res.ok ? (res.json() as Promise<NavBotPayload | null>) : null))
        .then((nav) => {
          if (!active || abort.signal.aborted) return;
          if (!nav) {
            setAuthState({
              signedIn: false,
              profileIncomplete: false,
              verificationStatus: null,
            });
            return;
          }
          setAuthState({
            signedIn: true,
            profileIncomplete: Boolean(nav.profileIncomplete),
            verificationStatus: nav.verificationStatus ?? "unverified",
          });
        })
        .catch(() => {});
    };

    loadStatus();
    window.addEventListener("unime:profile-updated", loadStatus);

    return () => {
      active = false;
      abort.abort();
      window.removeEventListener("unime:profile-updated", loadStatus);
    };
  }, [sessionPending, userId, pathname]);

  useEffect(() => {
    sleepingRef.current = sleeping;
  }, [sleeping]);

  useEffect(() => {
    surveyDoneRef.current = surveyDone;
  }, [surveyDone]);

  useEffect(() => {
    waDoneRef.current = waDone;
  }, [waDone]);

  useEffect(() => {
    promptIdRef.current = promptId;
  }, [promptId]);

  const clearCycle = () => {
    if (cycleTimerRef.current) {
      clearTimeout(cycleTimerRef.current);
      cycleTimerRef.current = null;
    }
  };

  const pickSmartPrompt = useCallback(
    (preferSection = true): string => {
      const current = promptIdRef.current;
      const { signedIn, profileIncomplete, verificationStatus } = authStateRef.current;

      if (
        signedIn &&
        !profileIncomplete &&
        (verificationStatus === "unverified" || verificationStatus === "rejected")
      ) {
        const verifyPool = allPrompts.filter((p) => p.kind === "verify");
        const freshVerify = verifyPool.filter((p) => p.id !== current);
        const source = freshVerify.length > 0 ? freshVerify : verifyPool;
        return source[Math.floor(Math.random() * source.length)].id;
      }

      const sDone = surveyDoneRef.current;
      const wDone = waDoneRef.current;
      const allowPending =
        signedIn && !profileIncomplete && verificationStatus === "pending";

      let pool = allPrompts.filter((p) => {
        if (p.kind === "verify") return false;
        if (p.kind === "pending" && !allowPending) return false;
        if (sDone && p.kind === "survey") return false;
        if (wDone && p.kind === "whatsapp") return false;
        return true;
      });
      if (pool.length === 0) {
        pool = allPrompts.filter((p) => p.kind === "share" || p.kind === "status");
      }

      if (preferSection && typeof window !== "undefined") {
        const planEl = document.getElementById("launch-plan");
        const statusEl = document.getElementById("status");
        const y = window.scrollY + window.innerHeight * 0.45;

        let preferredKinds: PromptKind[] = allowPending
          ? ["pending", "survey", "whatsapp"]
          : ["survey", "whatsapp"];
        if (statusEl && y >= statusEl.offsetTop) {
          preferredKinds = allowPending
            ? ["pending", "whatsapp", "share"]
            : ["whatsapp", "share", "survey"];
        } else if (planEl && y >= planEl.offsetTop) {
          preferredKinds = allowPending
            ? ["pending", "survey", "whatsapp"]
            : ["survey", "whatsapp", "status"];
        }

        const sectionPool = pool.filter((p) => preferredKinds.includes(p.kind) && p.id !== current);
        if (sectionPool.length > 0) {
          return sectionPool[Math.floor(Math.random() * sectionPool.length)].id;
        }
      }

      const fresh = pool.filter((p) => p.id !== current);
      const source = fresh.length > 0 ? fresh : pool;
      return source[Math.floor(Math.random() * source.length)].id;
    },
    [allPrompts]
  );

  const scheduleCycle = useCallback(
    (showNow: boolean, delayMs: number) => {
      clearCycle();
      if (sleepingRef.current) return;

      cycleTimerRef.current = setTimeout(() => {
        if (sleepingRef.current) return;
        if (showNow) {
          setPromptId(pickSmartPrompt(true));
          setBubbleVisible(true);
          scheduleCycle(false, 5200);
        } else {
          if (hoveredRef.current) {
            scheduleCycle(false, 2200);
            return;
          }
          setBubbleVisible(false);
          const pauseMs = 4800 + Math.floor(Math.random() * 3400);
          scheduleCycle(true, pauseMs);
        }
      }, delayMs);
    },
    [pickSmartPrompt]
  );

  // Immediately pop verify bubble if a signed-in unverified user navigates or completes onboarding drawer.
  useEffect(() => {
    if (!engaged || !mounted || sleeping) return;
    if (needsVerification) {
      setPromptId(pickSmartPrompt(false));
      setBubbleVisible(true);
      scheduleCycle(false, 6200);
    } else if (verificationPending) {
      setPromptId("pending-review");
      setBubbleVisible(true);
      scheduleCycle(false, 5200);
    }
  }, [
    engaged,
    mounted,
    sleeping,
    needsVerification,
    verificationPending,
    pickSmartPrompt,
    scheduleCycle,
  ]);

  // For signed-in unverified students, auto-engage after 1400ms so verify thought bubble appears right away.
  useEffect(() => {
    if (routeExcluded || engaged || authState.profileIncomplete) return;
    if (!needsVerification && !verificationPending) return;

    const timer = setTimeout(() => {
      setEngaged(true);
    }, 1400);
    return () => clearTimeout(timer);
  }, [
    routeExcluded,
    engaged,
    authState.profileIncomplete,
    needsVerification,
    verificationPending,
  ]);

  // Defer mounting and dynamic import of bot-avatars until the visitor scrolls
  // past the hero (or interacts on desktop) so initial paint/LCP/TBT stay clean.
  useEffect(() => {
    if (routeExcluded || engaged) return;
    const mobileQuery = window.matchMedia("(max-width: 767px)");
    let activated = false;

    const activate = () => {
      if (activated) return;
      if (mobileQuery.matches && window.scrollY < 320) return;
      activated = true;
      setEngaged(true);
      cleanup();
    };

    const onScroll = () => {
      if (window.scrollY >= (mobileQuery.matches ? 320 : 120)) {
        activate();
      }
    };

    const onDesktopInteract = () => {
      if (!mobileQuery.matches) activate();
    };

    const cleanup = () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointerdown", onDesktopInteract);
      window.removeEventListener("keydown", onDesktopInteract);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointerdown", onDesktopInteract, { passive: true });
    window.addEventListener("keydown", onDesktopInteract, { passive: true });

    return cleanup;
  }, [routeExcluded, engaged]);

  useEffect(() => {
    if (!engaged) return;
    let active = true;
    void import("bot-avatars").then((mod) => {
      if (active) {
        setBotAvatarComp(() => mod.BotAvatar as unknown as BotAvatarComponent);
      }
    });
    return () => {
      active = false;
    };
  }, [engaged]);

  // Hydrate theme + persisted flags + watch theme toggle + detect external survey clicks
  useEffect(() => {
    if (!engaged) return;
    setMounted(true);

    const syncTheme = () => {
      setIsDark(document.documentElement.dataset.theme === "dark");
    };
    syncTheme();

    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });

    const mql = window.matchMedia("(max-width: 767px)");
    const syncViewport = () => setIsMobile(mql.matches);
    syncViewport();
    mql.addEventListener("change", syncViewport);

    const savedSurvey = readFlag(STORAGE_SURVEY);
    const savedWa = readFlag(STORAGE_WA);
    const savedSleep = readFlag(STORAGE_SLEEP);

    setSurveyDone(savedSurvey);
    setWaDone(savedWa);
    setSleeping(savedSleep);
    surveyDoneRef.current = savedSurvey;
    waDoneRef.current = savedWa;
    sleepingRef.current = savedSleep;

    if (!savedSleep) {
      scheduleCycle(true, 1200);
    }

    const onDocClick = (e: MouseEvent) => {
      const link = (e.target as HTMLElement | null)?.closest<HTMLAnchorElement>("a[href]");
      if (!link) return;
      if (link.href === surveyUrl) {
        setSurveyDone(true);
        surveyDoneRef.current = true;
        writeFlag(STORAGE_SURVEY, true);
      } else if (link.href === whatsappUrl) {
        setWaDone(true);
        waDoneRef.current = true;
        writeFlag(STORAGE_WA, true);
      }
    };
    document.addEventListener("click", onDocClick);

    return () => {
      observer.disconnect();
      mql.removeEventListener("change", syncViewport);
      document.removeEventListener("click", onDocClick);
      clearCycle();
      if (workTimerRef.current) clearTimeout(workTimerRef.current);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, [engaged, scheduleCycle, surveyUrl, whatsappUrl]);

  const pulseWorking = (ms = 2200) => {
    setWorking(true);
    if (workTimerRef.current) clearTimeout(workTimerRef.current);
    workTimerRef.current = setTimeout(() => setWorking(false), ms);
  };

  const handleBotClick = () => {
    if (sleeping) {
      setSleeping(false);
      sleepingRef.current = false;
      writeFlag(STORAGE_SLEEP, false);
    }
    pulseWorking(2200);
    setPromptId(pickSmartPrompt(false));
    setBubbleVisible(true);
    scheduleCycle(false, 5200);
  };

  const handleSleep = () => {
    clearCycle();
    setBubbleVisible(false);
    setWorking(false);
    setSleeping(true);
    sleepingRef.current = true;
    writeFlag(STORAGE_SLEEP, true);
  };

  const handleShare = async () => {
    pulseWorking(1600);
    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({
          title: "UniMe — A platform for university life",
          text: "Vote which IT services and student tech marketplace features UniMe launches first:",
          url: siteUrl,
        });
        return;
      }
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(siteUrl);
      }
      setCopiedNotice(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedNotice(false), 2200);
    } catch {
      /* user cancelled share */
    }
  };

  const handleActionClick = (prompt: BotPrompt) => {
    if (prompt.kind === "survey") {
      setSurveyDone(true);
      surveyDoneRef.current = true;
      writeFlag(STORAGE_SURVEY, true);
      pulseWorking(1800);
    } else if (prompt.kind === "whatsapp") {
      setWaDone(true);
      waDoneRef.current = true;
      writeFlag(STORAGE_WA, true);
      pulseWorking(1800);
    } else if (prompt.kind === "share") {
      void handleShare();
    } else {
      pulseWorking(1200);
    }
  };

  const handleAreaEnter = () => {
    hoveredRef.current = true;
    if (!sleeping && !bubbleVisible) {
      setPromptId(pickSmartPrompt(true));
      setBubbleVisible(true);
    }
  };

  const handleAreaLeave = () => {
    hoveredRef.current = false;
    if (!sleeping && bubbleVisible) {
      scheduleCycle(false, 2200);
    }
  };

  if (
    routeExcluded ||
    authState.profileIncomplete ||
    !engaged ||
    !mounted ||
    !BotAvatarComp
  ) {
    return null;
  }

  const currentPrompt = allPrompts.find((p) => p.id === promptId) ?? allPrompts[0];
  const ghostColor = isDark ? "#34d399" : "#10b981";
  const isInternalRoute =
    Boolean(currentPrompt.href) &&
    !currentPrompt.external &&
    currentPrompt.href!.startsWith("/");

  return (
    <aside
      className="corner-bot"
      data-sleeping={sleeping ? "true" : "false"}
      aria-label="UniMe assistant"
      onMouseEnter={handleAreaEnter}
      onMouseLeave={handleAreaLeave}
    >
      <div
        className="corner-bot__thought"
        data-visible={!sleeping && bubbleVisible ? "true" : "false"}
        aria-hidden={sleeping || !bubbleVisible}
      >
        <div
          className="corner-bot__bubble-wrap"
          data-priority={currentPrompt.kind === "verify" ? "verify" : undefined}
        >
          {currentPrompt.href && isInternalRoute ? (
            <Link
              className="corner-bot__bubble"
              href={currentPrompt.href}
              tabIndex={!sleeping && bubbleVisible ? 0 : -1}
              onClick={() => handleActionClick(currentPrompt)}
            >
              <span className="corner-bot__text">{currentPrompt.text}</span>
              <span className="corner-bot__cta">{currentPrompt.cta}</span>
            </Link>
          ) : currentPrompt.href ? (
            <a
              className="corner-bot__bubble"
              href={currentPrompt.href}
              target={currentPrompt.external ? "_blank" : undefined}
              rel={currentPrompt.external ? "noopener noreferrer" : undefined}
              tabIndex={!sleeping && bubbleVisible ? 0 : -1}
              onClick={() => handleActionClick(currentPrompt)}
            >
              <span className="corner-bot__text">{currentPrompt.text}</span>
              <span className="corner-bot__cta">{currentPrompt.cta}</span>
            </a>
          ) : (
            <button
              type="button"
              className="corner-bot__bubble"
              tabIndex={!sleeping && bubbleVisible ? 0 : -1}
              onClick={() => handleActionClick(currentPrompt)}
            >
              <span className="corner-bot__text">{currentPrompt.text}</span>
              <span className="corner-bot__cta">
                {copiedNotice ? "Link copied! ✓" : currentPrompt.cta}
              </span>
            </button>
          )}
          <button
            type="button"
            className="corner-bot__sleep"
            aria-label="Put UniMe ghost to sleep"
            title="Put ghost to sleep"
            tabIndex={!sleeping && bubbleVisible ? 0 : -1}
            onClick={handleSleep}
          >
            <svg width="11" height="11" viewBox="0 0 14 14" fill="none" aria-hidden="true">
              <path d="M3.5 3.5l7 7M10.5 3.5l-7 7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <span className="corner-bot__dot corner-bot__dot--lg" aria-hidden="true" />
        <span className="corner-bot__dot corner-bot__dot--sm" aria-hidden="true" />
      </div>

      <button
        type="button"
        className="corner-bot__trigger"
        aria-label={
          sleeping
            ? "UniMe ghost is sleeping. Click to wake up."
            : `UniMe ghost: ${currentPrompt.text}. Click for another suggestion.`
        }
        onClick={handleBotClick}
      >
        {sleeping && (
          <span className="corner-bot__zzz" aria-hidden="true">
            zZz
          </span>
        )}
        <BotAvatarComp
          type="ghost"
          face="mouth"
          state={sleeping ? "sleeping" : working ? "working" : "default"}
          size={isMobile ? 64 : 96}
          color={ghostColor}
          shading="plastic"
          glasses="round"
          depth={1.1}
          roundness={1}
          shadow={0.85}
          highlight={1.6}
          rim={0.95}
          spread={1.35}
          whirl={0.9}
          theme="auto"
        />
      </button>
    </aside>
  );
}
