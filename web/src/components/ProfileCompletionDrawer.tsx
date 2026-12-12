"use client";

import gsap from "gsap";
import { usePathname } from "next/navigation";
import { useActionState, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { signOutAction } from "@/app/auth/actions";
import {
  checkHandleAvailabilityAction,
  saveQuickOnboardingAction,
  type ActionState,
} from "@/app/settings/profile/actions";
import SuggestInput from "@/components/SuggestInput";
import UniSelect, { type SelectOption } from "@/components/UniSelect";
import { authClient } from "@/lib/auth/client";
import { DEGREE_SUGGESTIONS } from "@/lib/data/academics";
import { shakeElements } from "@/lib/motion/shake";
import { validateRequiredProfileFields } from "@/lib/validators/profile";
import { placeholders } from "@/lib/placeholders";

type NavProfilePayload = {
  handle: string | null;
  displayName: string;
  universityId: string | null;
  customUniversityName: string | null;
  degreeProgram: string | null;
  profileIncomplete?: boolean;
};

type ApiUniversity = {
  id: string;
  name: string;
  shortName: string;
  slug: string;
};

const EXCLUDED_PREFIXES = ["/onboarding", "/login", "/auth", "/admin", "/settings"];
const INITIAL_STATE: ActionState = { ok: false };

function isExcludedPath(pathname: string | null): boolean {
  if (!pathname) return true;
  return EXCLUDED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export default function ProfileCompletionDrawer() {
  const pathname = usePathname();
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const userId = session?.user?.id;
  const excluded = isExcludedPath(pathname);

  const [open, setOpen] = useState(false);
  const [universities, setUniversities] = useState<ApiUniversity[]>([]);
  const [handle, setHandle] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [selectedUni, setSelectedUni] = useState("");
  const [customUni, setCustomUni] = useState("");
  const [degreeProgram, setDegreeProgram] = useState("");
  const [handleStatus, setHandleStatus] = useState<{
    checking: boolean;
    available?: boolean;
    reason?: string;
  }>({ checking: false });
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});
  const [guardBanner, setGuardBanner] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  const [state, formAction, pending] = useActionState(
    saveQuickOnboardingAction,
    INITIAL_STATE
  );

  const panelRef = useRef<HTMLDivElement>(null);
  const handleFieldRef = useRef<HTMLLabelElement>(null);
  const displayNameFieldRef = useRef<HTMLLabelElement>(null);
  const universityFieldRef = useRef<HTMLDivElement>(null);
  const customUniFieldRef = useRef<HTMLLabelElement>(null);
  const degreeFieldRef = useRef<HTMLLabelElement>(null);

  const fieldErrors = useMemo(
    () => ({ ...(state.fieldErrors ?? {}), ...clientErrors }),
    [state.fieldErrors, clientErrors]
  );

  const universityOptions = useMemo<SelectOption[]>(
    () => [
      ...universities.map((uni) => ({
        value: uni.id,
        label: uni.name,
        badge: uni.shortName,
        keywords: uni.slug,
      })),
      {
        value: "__other__",
        label: "Other university / institute",
        badge: "Custom",
        pinned: true,
      },
    ],
    [universities]
  );

  const clearFieldError = useCallback((key: string) => {
    setClientErrors((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  const getFieldElement = useCallback((key: string): HTMLElement | null => {
    switch (key) {
      case "handle":
        return handleFieldRef.current;
      case "displayName":
        return displayNameFieldRef.current;
      case "universityId":
        return universityFieldRef.current;
      case "customUniversityName":
        return customUniFieldRef.current;
      case "degreeProgram":
        return degreeFieldRef.current;
      default:
        return null;
    }
  }, []);

  // Fetch /api/me/nav when signed in on public routes to check mandatory profile completion.
  useEffect(() => {
    if (sessionPending || !userId || excluded) {
      setOpen(false);
      return;
    }

    const abort = new AbortController();
    fetch("/api/me/nav", { cache: "no-store", signal: abort.signal })
      .then((res) => (res.ok ? (res.json() as Promise<NavProfilePayload | null>) : null))
      .then(async (nav) => {
        if (!nav || abort.signal.aborted) return;
        if (!nav.profileIncomplete) {
          setOpen(false);
          return;
        }

        setHandle(nav.handle ?? "");
        setDisplayName(nav.displayName ?? "");
        setSelectedUni(
          nav.universityId ?? (nav.customUniversityName ? "__other__" : "")
        );
        setCustomUni(nav.customUniversityName ?? "");
        setDegreeProgram(nav.degreeProgram ?? "");

        try {
          const uniRes = await fetch("/api/universities", { signal: abort.signal });
          if (uniRes.ok && !abort.signal.aborted) {
            const list = (await uniRes.json()) as ApiUniversity[];
            setUniversities(list);
          }
        } catch {
          /* ignore network errors */
        }

        if (!abort.signal.aborted) {
          setOpen(true);
        }
      })
      .catch(() => {});

    return () => abort.abort();
  }, [sessionPending, userId, excluded, pathname]);

  // Coordinate body scroll lock and CornerBot visibility while drawer is open.
  useEffect(() => {
    if (!open || excluded) {
      delete document.documentElement.dataset.profileDrawer;
      return;
    }

    document.documentElement.dataset.profileDrawer = "open";
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";

    if (
      panelRef.current &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      gsap.fromTo(
        panelRef.current,
        { x: 48, opacity: 0 },
        { x: 0, opacity: 1, duration: 0.34, ease: "power3.out", clearProps: "transform" }
      );
    }

    return () => {
      delete document.documentElement.dataset.profileDrawer;
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
    };
  }, [open, excluded]);

  // Debounced live username availability check.
  useEffect(() => {
    if (!open) return;
    const cleaned = handle.trim().toLowerCase().replace(/^@+/, "");
    if (cleaned.length < 3) {
      setHandleStatus({ checking: false });
      return;
    }

    let cancelled = false;
    setHandleStatus({ checking: true });
    const timer = setTimeout(async () => {
      try {
        const res = await checkHandleAvailabilityAction(cleaned);
        if (!cancelled) {
          setHandleStatus({
            checking: false,
            available: res.available,
            reason: res.reason,
          });
        }
      } catch {
        if (!cancelled) setHandleStatus({ checking: false });
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [handle, open]);

  // Shake server errors if action returns invalid fields.
  useEffect(() => {
    if (!state.fieldErrors) return;
    const targets = Object.keys(state.fieldErrors).map(getFieldElement);
    shakeElements(targets);
  }, [state, getFieldElement]);

  // Close drawer smoothly once saved, notify navbar/ghost, and trigger Welcome modal.
  useEffect(() => {
    if (!state.ok) return;
    window.dispatchEvent(new Event("unime:profile-updated"));

    const triggerWelcome = () => {
      setOpen(false);
      window.dispatchEvent(
        new CustomEvent("unime:welcome", {
          detail: { displayName: displayName.trim() || "Student" },
        })
      );
    };

    if (
      panelRef.current &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      gsap.to(panelRef.current, {
        x: 42,
        opacity: 0,
        duration: 0.22,
        ease: "power2.in",
        onComplete: triggerWelcome,
      });
    } else {
      triggerWelcome();
    }
  }, [state, displayName]);

  const attemptDismiss = useCallback(() => {
    const errs = validateRequiredProfileFields({
      handle,
      displayName,
      universityId: selectedUni,
      customUniversityName: customUni,
      degreeProgram,
    });
    if (!errs.handle && handleStatus.available === false) {
      errs.handle = handleStatus.reason ?? "That username is already taken.";
    }

    if (Object.keys(errs).length > 0) {
      setClientErrors(errs);
      setGuardBanner(
        "Please fill in these required details first — you can verify your Student ID later."
      );
      shakeElements(Object.keys(errs).map(getFieldElement));
      return;
    }

    setGuardBanner("Click 'Save & continue' below to finish setup first.");
    shakeElements([panelRef.current], { focusFirst: false });
  }, [
    handle,
    displayName,
    selectedUni,
    customUni,
    degreeProgram,
    handleStatus.available,
    handleStatus.reason,
    getFieldElement,
  ]);

  // Intercept Escape key so drawer enforces completion instead of silently closing.
  useEffect(() => {
    if (!open || excluded) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        attemptDismiss();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, excluded, attemptDismiss]);

  const handleFormSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    const errs = validateRequiredProfileFields({
      handle,
      displayName,
      universityId: selectedUni,
      customUniversityName: customUni,
      degreeProgram,
    });
    if (!errs.handle && handleStatus.available === false) {
      errs.handle = handleStatus.reason ?? "That username is already taken.";
    }

    if (Object.keys(errs).length > 0) {
      event.preventDefault();
      setClientErrors(errs);
      setGuardBanner(
        "Please fill in Username, Display name, University, and Degree program."
      );
      shakeElements(Object.keys(errs).map(getFieldElement));
      return;
    }

    setClientErrors({});
    setGuardBanner(null);
  };

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await authClient.signOut();
    } catch {
      try {
        await signOutAction();
      } catch {
        /* ignore */
      }
    }
    window.location.assign("/");
  };

  if (!open || excluded) return null;

  const bannerError = guardBanner ?? state.error;

  return (
    <div className="profile-drawer__root">
      <div
        className="profile-drawer__backdrop"
        onClick={attemptDismiss}
        aria-hidden="true"
      />
      <aside
        ref={panelRef}
        className="profile-drawer__panel lg-glass"
        data-glass=""
        data-lg-refraction="22"
        data-lg-bezel="24"
        data-lg-blur="3"
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-drawer-title"
      >
        <div className="profile-drawer__top">
          <div className="profile-drawer__header">
            <div>
              <p className="eyebrow">Finish your profile</p>
              <h2 id="profile-drawer-title" className="profile-drawer__title">
                One quick step before exploring
              </h2>
            </div>
            <button
              type="button"
              className="profile-drawer__close"
              aria-label="Required fields must be filled first"
              onClick={attemptDismiss}
            >
              ×
            </button>
          </div>

          <p className="profile-drawer__lead">
            Fill in your student basics now. Student ID verification can be done later in settings.
          </p>

          {bannerError && (
            <div className="account-alert account-alert--error" role="alert">
              {bannerError}
            </div>
          )}
        </div>

        <form
          action={formAction}
          onSubmit={handleFormSubmit}
          noValidate
          className="account-form profile-drawer__form"
        >
          <div className="profile-drawer__fields">
          <label
            ref={handleFieldRef}
            className="account-field"
            data-invalid={
              Boolean(fieldErrors.handle || handleStatus.available === false)
                ? "true"
                : undefined
            }
          >
            <span>Username *</span>
            <div className="account-input-prefix">
              <span>@</span>
              <input
                type="text"
                name="handle"
                required
                minLength={3}
                maxLength={24}
                autoCapitalize="none"
                autoCorrect="off"
                placeholder={placeholders.handle}
                aria-invalid={
                  Boolean(fieldErrors.handle || handleStatus.available === false) ||
                  undefined
                }
                value={handle}
                onChange={(e) => {
                  setHandle(e.target.value.toLowerCase());
                  clearFieldError("handle");
                  setGuardBanner(null);
                }}
              />
            </div>
            {fieldErrors.handle ? (
              <small className="account-field__error">{fieldErrors.handle}</small>
            ) : handleStatus.checking ? (
              <small className="account-field__hint">Checking availability…</small>
            ) : handleStatus.available === true ? (
              <small className="account-field__ok">@{handle} is available</small>
            ) : handleStatus.available === false ? (
              <small className="account-field__error">{handleStatus.reason}</small>
            ) : (
              <small className="account-field__hint">
                3–24 lowercase letters, numbers, or _
              </small>
            )}
          </label>

          <label
            ref={displayNameFieldRef}
            className="account-field"
            data-invalid={Boolean(fieldErrors.displayName) ? "true" : undefined}
          >
            <span>Display name *</span>
            <input
              type="text"
              name="displayName"
              required
              minLength={2}
              maxLength={60}
              aria-invalid={Boolean(fieldErrors.displayName) || undefined}
              value={displayName}
              onChange={(e) => {
                setDisplayName(e.target.value);
                clearFieldError("displayName");
                setGuardBanner(null);
              }}
              placeholder={placeholders.displayName}
            />
            {fieldErrors.displayName && (
              <small className="account-field__error">{fieldErrors.displayName}</small>
            )}
          </label>

          <div
            ref={universityFieldRef}
            className="account-field"
            data-invalid={Boolean(fieldErrors.universityId) ? "true" : undefined}
          >
            <label htmlFor="drawer-university">University / institute *</label>
            <UniSelect
              id="drawer-university"
              name="universityId"
              value={selectedUni}
              onChange={(next) => {
                setSelectedUni(next);
                clearFieldError("universityId");
                clearFieldError("customUniversityName");
                setGuardBanner(null);
              }}
              options={universityOptions}
              placeholder={placeholders.university}
              searchable
              required
              invalid={Boolean(fieldErrors.universityId)}
            />
            {fieldErrors.universityId && (
              <small className="account-field__error">{fieldErrors.universityId}</small>
            )}
          </div>

          {selectedUni === "__other__" && (
            <label
              ref={customUniFieldRef}
              className="account-field"
              data-invalid={
                Boolean(fieldErrors.customUniversityName) ? "true" : undefined
              }
            >
              <span>Your university or institute name *</span>
              <input
                type="text"
                name="customUniversityName"
                required
                minLength={3}
                maxLength={120}
                aria-invalid={Boolean(fieldErrors.customUniversityName) || undefined}
                value={customUni}
                onChange={(e) => {
                  setCustomUni(e.target.value);
                  clearFieldError("customUniversityName");
                  setGuardBanner(null);
                }}
                placeholder={placeholders.universityName}
              />
              {fieldErrors.customUniversityName && (
                <small className="account-field__error">
                  {fieldErrors.customUniversityName}
                </small>
              )}
            </label>
          )}

          <label
            ref={degreeFieldRef}
            className="account-field"
            data-invalid={Boolean(fieldErrors.degreeProgram) ? "true" : undefined}
          >
            <span>Degree program *</span>
            <SuggestInput
              name="degreeProgram"
              maxLength={100}
              value={degreeProgram}
              onValueChange={(next) => {
                setDegreeProgram(next);
                clearFieldError("degreeProgram");
                setGuardBanner(null);
              }}
              required
              ariaInvalid={Boolean(fieldErrors.degreeProgram)}
              placeholder={placeholders.degreeProgram}
              suggestions={DEGREE_SUGGESTIONS}
            />
            {fieldErrors.degreeProgram && (
              <small className="account-field__error">{fieldErrors.degreeProgram}</small>
            )}
          </label>
          </div>

          <div className="profile-drawer__footer">
            <button
              type="submit"
              className="btn btn--primary account-btn-full"
              disabled={pending}
            >
              {pending ? "Saving…" : "Save & continue"}
            </button>
            <button
              type="button"
              className="profile-drawer__signout"
              onClick={() => void handleSignOut()}
              disabled={signingOut}
            >
              {signingOut ? "Signing out…" : "Wrong account? Sign out"}
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}
