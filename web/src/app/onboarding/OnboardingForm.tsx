"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import UniSelect, { type SelectOption } from "@/components/UniSelect";
import SuggestInput from "@/components/SuggestInput";
import { DEGREE_SUGGESTIONS, FACULTY_SUGGESTIONS } from "@/lib/data/academics";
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

export default function OnboardingForm({
  profile,
  universities,
}: OnboardingFormProps) {
  const [state, formAction, pending] = useActionState(
    completeOnboardingAction,
    INITIAL_STATE
  );

  const [handle, setHandle] = useState(profile.handle ?? "");
  const [handleStatus, setHandleStatus] = useState<{
    checking: boolean;
    available?: boolean;
    reason?: string;
  }>({ checking: false });

  const [selectedUni, setSelectedUni] = useState(
    profile.universityId ?? (profile.customUniversityName ? "__other__" : "")
  );
  const [customUni, setCustomUni] = useState(profile.customUniversityName ?? "");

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

  const isVerified = profile.verificationStatus === "verified";

  return (
    <div className="account-card">
      <p className="eyebrow">Step 1 of 1 · Student profile</p>
      <h1 className="account-title">Set up your UniMe profile</h1>
      <p className="account-lead">
        Pick your username and university details. Only your campus profile is public — your email and contact info stay private.
      </p>

      {isVerified && (
        <div className="account-alert account-alert--ok" role="status">
          Your institutional Google email was automatically verified.
        </div>
      )}

      {state.error && (
        <div className="account-alert account-alert--error" role="alert">
          {state.error}
        </div>
      )}

      <form action={formAction} className="account-form">
        <div className="account-grid-2">
          <label
            className="account-field"
            data-invalid={Boolean(state.fieldErrors?.handle || handleStatus.available === false) ? "true" : undefined}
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
                value={handle}
                onChange={(e) => setHandle(e.target.value.toLowerCase())}
              />
            </div>
            {state.fieldErrors?.handle ? (
              <small className="account-field__error">{state.fieldErrors.handle}</small>
            ) : handleStatus.checking ? (
              <small className="account-field__hint">Checking availability…</small>
            ) : handleStatus.available === true ? (
              <small className="account-field__ok">Available · uni-me.vercel.app/u/{handle}</small>
            ) : handleStatus.available === false ? (
              <small className="account-field__error">{handleStatus.reason}</small>
            ) : (
              <small className="account-field__hint">3–24 lowercase letters, numbers, or _</small>
            )}
          </label>

          <label
            className="account-field"
            data-invalid={Boolean(state.fieldErrors?.displayName) ? "true" : undefined}
          >
            <span>Display name *</span>
            <input
              type="text"
              name="displayName"
              required
              minLength={2}
              maxLength={60}
              defaultValue={profile.displayName}
              placeholder="Your name"
            />
            {state.fieldErrors?.displayName && (
              <small className="account-field__error">{state.fieldErrors.displayName}</small>
            )}
          </label>
        </div>

        <div
          className="account-field"
          data-invalid={Boolean(state.fieldErrors?.universityId) ? "true" : undefined}
        >
          <label htmlFor="onboarding-university">
            University / higher-education institute *
          </label>
          <UniSelect
            id="onboarding-university"
            name="universityId"
            value={selectedUni}
            onChange={setSelectedUni}
            options={universityOptions}
            placeholder="Select your university or institute"
            searchable
            required
            invalid={Boolean(state.fieldErrors?.universityId)}
          />
          {state.fieldErrors?.universityId && (
            <small className="account-field__error">{state.fieldErrors.universityId}</small>
          )}
        </div>

        {selectedUni === "__other__" && (
          <label
            className="account-field"
            data-invalid={Boolean(state.fieldErrors?.customUniversityName) ? "true" : undefined}
          >
            <span>Your university or institute name *</span>
            <input
              type="text"
              name="customUniversityName"
              required
              minLength={3}
              maxLength={120}
              value={customUni}
              onChange={(e) => setCustomUni(e.target.value)}
              placeholder="e.g. Sri Lanka Technological Campus"
            />
            {state.fieldErrors?.customUniversityName && (
              <small className="account-field__error">
                {state.fieldErrors.customUniversityName}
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
            className="account-field"
            data-invalid={Boolean(state.fieldErrors?.degreeProgram) ? "true" : undefined}
          >
            <span>Degree program</span>
            <SuggestInput
              name="degreeProgram"
              maxLength={100}
              defaultValue={profile.degreeProgram ?? ""}
              placeholder="e.g. BSc (Hons) in IT"
              suggestions={DEGREE_SUGGESTIONS}
            />
            {state.fieldErrors?.degreeProgram && (
              <small className="account-field__error">{state.fieldErrors.degreeProgram}</small>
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
          <button type="submit" className="btn btn--primary" disabled={pending}>
            {pending ? "Saving profile…" : "Complete setup"}
          </button>
        </div>
      </form>
    </div>
  );
}
