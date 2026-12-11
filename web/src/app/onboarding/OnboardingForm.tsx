"use client";

import { useActionState, useCallback, useEffect, useMemo, useRef, useState } from "react";
import UniSelect, { type SelectOption } from "@/components/UniSelect";
import SuggestInput from "@/components/SuggestInput";
import { DEGREE_SUGGESTIONS, FACULTY_SUGGESTIONS } from "@/lib/data/academics";
import { shakeElements } from "@/lib/motion/shake";
import { SITE_URL } from "@/lib/seo";
import { validateRequiredProfileFields } from "@/lib/validators/profile";
import type { University, UserProfile } from "@/db/schema";
import {
  checkHandleAvailabilityAction,
  completeOnboardingAction,
  type ActionState,
} from "@/app/settings/profile/actions";

type OnboardingFormProps = {
  profile: UserProfile;
  universities: University[];
};

const INITIAL_STATE: ActionState = { ok: false };
const DISPLAY_HOST = SITE_URL.replace(/^https?:\/\//, "");

export default function OnboardingForm({
  profile,
  universities,
}: OnboardingFormProps) {
  const [state, formAction, pending] = useActionState(
    completeOnboardingAction,
    INITIAL_STATE
  );

  const [handle, setHandle] = useState(profile.handle ?? "");
  const [displayName, setDisplayName] = useState(profile.displayName ?? "");
  const [handleStatus, setHandleStatus] = useState<{
    checking: boolean;
    available?: boolean;
    reason?: string;
  }>({ checking: false });

  const [selectedUni, setSelectedUni] = useState(
    profile.universityId ?? (profile.customUniversityName ? "__other__" : "")
  );
  const [customUni, setCustomUni] = useState(profile.customUniversityName ?? "");
  const [degreeProgram, setDegreeProgram] = useState(profile.degreeProgram ?? "");

  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});
  const [guardBanner, setGuardBanner] = useState<string | null>(null);

  const handleFieldRef = useRef<HTMLLabelElement>(null);
  const displayNameFieldRef = useRef<HTMLLabelElement>(null);
  const universityFieldRef = useRef<HTMLDivElement>(null);
  const customUniFieldRef = useRef<HTMLLabelElement>(null);
  const degreeFieldRef = useRef<HTMLLabelElement>(null);
  const submitBtnRef = useRef<HTMLButtonElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);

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

  const runClientValidation = useCallback(() => {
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
    return errs;
  }, [
    handle,
    displayName,
    selectedUni,
    customUni,
    degreeProgram,
    handleStatus.available,
    handleStatus.reason,
  ]);

  const triggerInvalidFeedback = useCallback(
    (errs: Record<string, string>, message: string) => {
      setClientErrors(errs);
      setGuardBanner(message);
      const targets = Object.keys(errs).map(getFieldElement);
      shakeElements(targets.length > 0 ? targets : [alertRef.current]);
    },
    [getFieldElement]
  );

  useEffect(() => {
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
  }, [handle]);

  // Shake server-invalidated fields if the server returns fieldErrors
  useEffect(() => {
    if (!state.fieldErrors) return;
    const targets = Object.keys(state.fieldErrors).map(getFieldElement);
    shakeElements(targets);
  }, [state, getFieldElement]);

  // Block leaving /onboarding via links (top logo, footer, menu links) until mandatory profile fields are saved
  useEffect(() => {
    const onDocumentClickCapture = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      if (target.closest(".account-form")) return;
      if (
        target.closest(".site-header__theme") ||
        target.closest(".profile-menu-signout") ||
        target.closest(".profile-menu-trigger")
      ) {
        return;
      }

      const anchor = target.closest<HTMLAnchorElement>("a[href]");
      if (!anchor) return;

      event.preventDefault();
      event.stopPropagation();

      const errs = runClientValidation();
      if (Object.keys(errs).length > 0) {
        triggerInvalidFeedback(
          errs,
          "You need to fill in Username, Display name, University, and Degree program before leaving this page."
        );
        return;
      }

      setGuardBanner("Click 'Complete setup' below to save your profile before leaving.");
      shakeElements([submitBtnRef.current], { focusFirst: false });
    };

    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (pending) return;
      event.preventDefault();
      event.returnValue = "";
    };

    document.addEventListener("click", onDocumentClickCapture, true);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      document.removeEventListener("click", onDocumentClickCapture, true);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [pending, runClientValidation, triggerInvalidFeedback]);

  const handleFormSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    const errs = runClientValidation();
    if (Object.keys(errs).length > 0) {
      event.preventDefault();
      triggerInvalidFeedback(
        errs,
        "Please fill in Username, Display name, University, and Degree program before continuing."
      );
      return;
    }
    setClientErrors({});
    setGuardBanner(null);
  };

  const isVerified = profile.verificationStatus === "verified";
  const bannerError = guardBanner ?? state.error;

  return (
    <div className="account-card">
      <p className="eyebrow">Step 1 of 1 · Student profile</p>
      <h1 className="account-title">Set up your UniMe profile</h1>
      <p className="account-lead">
        Username, Display name, University, and Degree program are required before you continue. You can verify your Student ID later — only your campus profile is public.
      </p>

      {isVerified && (
        <div className="account-alert account-alert--ok" role="status">
          Your institutional Google email was automatically verified.
        </div>
      )}

      {bannerError && (
        <div ref={alertRef} className="account-alert account-alert--error" role="alert">
          {bannerError}
        </div>
      )}

      <form action={formAction} onSubmit={handleFormSubmit} noValidate className="account-form">
        <div className="account-grid-2">
          <label
            ref={handleFieldRef}
            className="account-field"
            data-invalid={Boolean(fieldErrors.handle || handleStatus.available === false) ? "true" : undefined}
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
                pattern="[a-zA-Z0-9_]{3,24}"
                autoCapitalize="none"
                autoCorrect="off"
                placeholder="your_username"
                aria-invalid={Boolean(fieldErrors.handle || handleStatus.available === false) || undefined}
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
              <small className="account-field__ok">Available · {DISPLAY_HOST}/u/{handle}</small>
            ) : handleStatus.available === false ? (
              <small className="account-field__error">{handleStatus.reason}</small>
            ) : (
              <small className="account-field__hint">3–24 lowercase letters, numbers, or _</small>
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
              placeholder="Your name"
            />
            {fieldErrors.displayName && (
              <small className="account-field__error">{fieldErrors.displayName}</small>
            )}
          </label>
        </div>

        <div
          ref={universityFieldRef}
          className="account-field"
          data-invalid={Boolean(fieldErrors.universityId) ? "true" : undefined}
        >
          <label htmlFor="onboarding-university">
            University / higher-education institute *
          </label>
          <UniSelect
            id="onboarding-university"
            name="universityId"
            value={selectedUni}
            onChange={(next) => {
              setSelectedUni(next);
              clearFieldError("universityId");
              clearFieldError("customUniversityName");
              setGuardBanner(null);
            }}
            options={universityOptions}
            placeholder="Select your university or institute"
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
            data-invalid={Boolean(fieldErrors.customUniversityName) ? "true" : undefined}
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
              placeholder="e.g. Sri Lanka Technological Campus"
            />
            {fieldErrors.customUniversityName && (
              <small className="account-field__error">
                {fieldErrors.customUniversityName}
              </small>
            )}
          </label>
        )}

        <div className="account-grid-3">
          <label
            className="account-field"
            data-invalid={Boolean(state.fieldErrors?.faculty) ? "true" : undefined}
          >
            <span>Faculty</span>
            <SuggestInput
              name="faculty"
              maxLength={80}
              defaultValue={profile.faculty ?? ""}
              placeholder="e.g. Computing"
              suggestions={FACULTY_SUGGESTIONS}
            />
            {state.fieldErrors?.faculty && (
              <small className="account-field__error">{state.fieldErrors.faculty}</small>
            )}
          </label>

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
              placeholder="e.g. BSc (Hons) in IT"
              suggestions={DEGREE_SUGGESTIONS}
            />
            {fieldErrors.degreeProgram && (
              <small className="account-field__error">{fieldErrors.degreeProgram}</small>
            )}
          </label>

          <label
            className="account-field"
            data-invalid={Boolean(state.fieldErrors?.intakeYear) ? "true" : undefined}
          >
            <span>Intake year</span>
            <input
              type="number"
              name="intakeYear"
              min={2015}
              max={2040}
              defaultValue={profile.intakeYear ?? ""}
              placeholder="2024"
            />
            {state.fieldErrors?.intakeYear && (
              <small className="account-field__error">{state.fieldErrors.intakeYear}</small>
            )}
          </label>
        </div>

        <label
          className="account-field"
          data-invalid={Boolean(state.fieldErrors?.bio) ? "true" : undefined}
        >
          <span>Short bio (optional)</span>
          <textarea
            name="bio"
            rows={3}
            maxLength={280}
            defaultValue={profile.bio ?? ""}
            placeholder="What are you studying or building this semester?"
          />
          {state.fieldErrors?.bio && (
            <small className="account-field__error">{state.fieldErrors.bio}</small>
          )}
        </label>

        <label className="account-field">
          <span>Skills (comma-separated, optional)</span>
          <input
            type="text"
            name="skills"
            defaultValue={profile.skills.join(", ")}
            placeholder="React, Python, Arduino, Linux setup"
          />
        </label>

        <label className="account-checkbox">
          <input
            type="checkbox"
            name="canOfferServices"
            defaultChecked={profile.canOfferServices}
          />
          <span>
            I’m interested in offering peer IT support, coding help, or tutoring when pilot listings open.
          </span>
        </label>

        <div className="account-form__actions">
          <button ref={submitBtnRef} type="submit" className="btn btn--primary" disabled={pending}>
            {pending ? "Saving profile…" : "Complete setup"}
          </button>
        </div>
      </form>
    </div>
  );
}
