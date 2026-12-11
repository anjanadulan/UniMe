"use client";

import {
  useActionState,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ArrowRight, Check, Mail, ShieldCheck } from "lucide-react";
import AuthSplitShell from "@/components/AuthSplitShell";
import UniSelect, { type SelectOption } from "@/components/UniSelect";
import {
  AskUserQuestions,
  type AskUserAnswer,
  type AskUserQuestion,
} from "@/components/ui/ask-user-questions";
import { ShapeProvider } from "@/lib/shape-context";
import { SizeProvider } from "@/lib/size-context";
import {
  HANDLE_REGEX,
  RESERVED_HANDLES,
  normalizeHandle,
} from "@/lib/validators/profile";
import type { University, UserProfile } from "@/db/schema";
import {
  checkHandleAvailabilityAction,
  requestUniEmailOtpAction,
  saveQuickOnboardingAction,
  verifyUniEmailOtpAction,
  type UniEmailOtpState,
} from "@/app/settings/profile/actions";

type OnboardingFormProps = {
  profile: UserProfile;
  universities: University[];
};

const POPULAR_UNI_SLUGS = ["uom", "uoc", "ucsc", "sliit", "nsbm", "nibm"];
const DEGREE_PRESETS = [
  { id: "BSc (Hons) in IT / Computing", title: "IT / Computing / Software Eng" },
  { id: "BSc Engineering (Hons)", title: "Engineering" },
  { id: "BSc / Biological & Physical Science", title: "Science" },
  { id: "BBA / Business & Management", title: "Business / Management" },
];
const INTAKE_YEARS = ["2026", "2025", "2024", "2023", "2022"];

const INITIAL_OTP_STATE: UniEmailOtpState = { ok: false, step: "form" };

export default function OnboardingForm({
  profile,
  universities,
}: OnboardingFormProps) {
  const alreadyVerified = profile.verificationStatus === "verified";

  const [stage, setStage] = useState<2 | 3>(2);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [savingProfile, setSavingProfile] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [answers, setAnswers] = useState<Record<string, AskUserAnswer>>(() => {
    const initial: Record<string, AskUserAnswer> = {};
    if (profile.displayName?.trim()) {
      initial.displayName = {
        questionId: "displayName",
        selectedIds: [],
        otherText: profile.displayName.trim(),
      };
    }
    if (profile.handle?.trim()) {
      initial.handle = {
        questionId: "handle",
        selectedIds: [],
        otherText: profile.handle.trim(),
      };
    }
    if (profile.universityId) {
      initial.university = {
        questionId: "university",
        selectedIds: [profile.universityId],
      };
    } else if (profile.customUniversityName) {
      initial.university = {
        questionId: "university",
        selectedIds: ["__more__"],
      };
    }
    if (profile.degreeProgram?.trim()) {
      const preset = DEGREE_PRESETS.find((d) => d.id === profile.degreeProgram);
      initial.degree = preset
        ? { questionId: "degree", selectedIds: [preset.id] }
        : {
            questionId: "degree",
            selectedIds: [],
            otherText: profile.degreeProgram.trim(),
          };
    }
    if (profile.intakeYear) {
      initial.intakeYear = {
        questionId: "intakeYear",
        selectedIds: [String(profile.intakeYear)],
      };
    }
    return initial;
  });

  // Searchable full campus / custom institute fallback for Question 3
  const [customPickerOpen, setCustomPickerOpen] = useState(false);
  const [pickerUniId, setPickerUniId] = useState(
    profile.universityId ?? (profile.customUniversityName ? "__other__" : "")
  );
  const [pickerCustomName, setPickerCustomName] = useState(
    profile.customUniversityName ?? ""
  );
  const [pickerError, setPickerError] = useState<string | null>(null);

  // Live @username availability check
  const handleDraft = normalizeHandle(answers.handle?.otherText ?? "");
  const [handleStatus, setHandleStatus] = useState<{
    checking: boolean;
    available?: boolean;
    reason?: string;
  }>({ checking: false });

  useEffect(() => {
    if (!HANDLE_REGEX.test(handleDraft) || RESERVED_HANDLES.has(handleDraft)) {
      setHandleStatus({ checking: false });
      return;
    }

    let cancelled = false;
    setHandleStatus({ checking: true });
    const timer = setTimeout(async () => {
      try {
        const res = await checkHandleAvailabilityAction(handleDraft);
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
    }, 320);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [handleDraft]);

  // Ref for synchronous validation inside AskUserQuestions `freeTextValidate`
  const handleStatusRef = useRef(handleStatus);
  handleStatusRef.current = handleStatus;
  const holdForMoreUniRef = useRef(false);

  const topUniversities = useMemo(() => {
    const bySlug = new Map(universities.map((u) => [u.slug.toLowerCase(), u]));
    const picked: University[] = [];
    for (const slug of POPULAR_UNI_SLUGS) {
      const match = bySlug.get(slug);
      if (match) picked.push(match);
    }
    return picked.length > 0 ? picked : universities.slice(0, 6);
  }, [universities]);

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

  // Resolve final university values from either Q3 quick pick or full picker
  const resolvedUni = useMemo(() => {
    const pickedId = answers.university?.selectedIds?.[0] ?? "";
    if (pickedId && pickedId !== "__more__") {
      return { universityId: pickedId, customUniversityName: "" };
    }
    return {
      universityId: pickerUniId,
      customUniversityName: pickerCustomName.trim(),
    };
  }, [answers.university, pickerUniId, pickerCustomName]);

  const resolvedUniversityRecord = useMemo(
    () =>
      universities.find((u) => u.id === resolvedUni.universityId) ?? null,
    [universities, resolvedUni.universityId]
  );

  const questions = useMemo<AskUserQuestion[]>(() => {
    const uniOptions = [
      ...topUniversities.map((u) => ({
        id: u.id,
        title: u.name,
        description: u.shortName,
      })),
      {
        id: "__more__",
        title: "Search all 25+ campuses / Other…",
        description: "Find any Sri Lankan university or institute",
      },
    ];

    return [
      {
        id: "displayName",
        title: "First, what should we call you?",
        freeText: true,
        freeTextMultiline: false,
        freeTextPlaceholder: "e.g. Anjana Dulan",
        skippable: false,
        nextLabel: "Next",
        freeTextValidate: (val) => {
          const trimmed = val.trim();
          if (trimmed.length < 2) return "Enter at least 2 characters.";
          if (trimmed.length > 60) return "Display name max 60 characters.";
          return null;
        },
      },
      {
        id: "handle",
        title: "Choose your public @username",
        freeText: true,
        freeTextMultiline: false,
        freeTextPlaceholder: "e.g. anjana_dulan (lowercase, 3–24 chars)",
        skippable: false,
        nextLabel: "Next",
        freeTextValidate: (val) => {
          const cleaned = normalizeHandle(val);
          if (!HANDLE_REGEX.test(cleaned)) {
            return "Use 3–24 lowercase letters, numbers, or underscores.";
          }
          if (RESERVED_HANDLES.has(cleaned)) {
            return "That username is reserved.";
          }
          if (handleStatusRef.current.available === false) {
            return (
              handleStatusRef.current.reason ?? "That username is already taken."
            );
          }
          return null;
        },
      },
      {
        id: "university",
        title: "Which university or institute do you attend?",
        options: uniOptions,
        skippable: false,
        layout: "inline",
        chipPosition: "left",
      },
      {
        id: "degree",
        title: "What are you studying?",
        options: DEGREE_PRESETS,
        allowOther: true,
        otherPlaceholder: "Type your exact degree program…",
        skippable: false,
        layout: "inline",
        chipPosition: "left",
      },
      {
        id: "intakeYear",
        title: "Which intake year started your degree?",
        options: INTAKE_YEARS.map((y) => ({ id: y, title: `${y} intake` })),
        allowOther: true,
        otherPlaceholder: "Another year (e.g. 2021)…",
        skippable: true,
        chipPosition: "left",
      },
    ];
  }, [topUniversities]);

  const handleAnswersChange = (next: Record<string, AskUserAnswer>) => {
    setAnswers(next);
    setSaveError(null);
    const uniChoice = next.university?.selectedIds?.[0];
    if (uniChoice === "__more__") {
      holdForMoreUniRef.current = true;
      setCustomPickerOpen(true);
    } else if (uniChoice) {
      holdForMoreUniRef.current = false;
      setCustomPickerOpen(false);
      setPickerUniId(uniChoice);
    }
  };

  const handleQuestionIndexChange = (nextIdx: number) => {
    setSaveError(null);
    if (holdForMoreUniRef.current && nextIdx > 2) {
      holdForMoreUniRef.current = false;
      setCustomPickerOpen(true);
      setQuestionIndex(2);
      return;
    }
    setCustomPickerOpen(false);
    setQuestionIndex(nextIdx);
  };

  const confirmCustomPicker = () => {
    setPickerError(null);
    if (!pickerUniId) {
      setPickerError("Select your university or choose Other.");
      return;
    }
    if (pickerUniId === "__other__" && pickerCustomName.trim().length < 3) {
      setPickerError("Enter your institute name (at least 3 characters).");
      return;
    }
    setCustomPickerOpen(false);
    setQuestionIndex(3);
  };

  const persistProfileAndProceed = async (
    finalAnswers: Record<string, AskUserAnswer>
  ) => {
    setSaveError(null);

    const displayNameVal = (finalAnswers.displayName?.otherText ?? "").trim();
    const handleVal = normalizeHandle(finalAnswers.handle?.otherText ?? "");
    const uniIdChoice = finalAnswers.university?.selectedIds?.[0] ?? "";
    const effectiveUniId =
      uniIdChoice && uniIdChoice !== "__more__" ? uniIdChoice : pickerUniId;
    const effectiveCustomUni =
      effectiveUniId === "__other__" ? pickerCustomName.trim() : "";

    const degreeChoice =
      finalAnswers.degree?.selectedIds?.[0] ||
      finalAnswers.degree?.otherText?.trim() ||
      "";

    const yearChoice = finalAnswers.intakeYear?.skipped
      ? ""
      : finalAnswers.intakeYear?.selectedIds?.[0] ||
        finalAnswers.intakeYear?.otherText?.trim() ||
        "";

    if (displayNameVal.length < 2) {
      setQuestionIndex(0);
      setSaveError("Enter your display name to continue.");
      return;
    }
    if (!HANDLE_REGEX.test(handleVal) || RESERVED_HANDLES.has(handleVal)) {
      setQuestionIndex(1);
      setSaveError("Pick a valid @username to continue.");
      return;
    }
    if (!effectiveUniId) {
      setQuestionIndex(2);
      setCustomPickerOpen(true);
      setSaveError("Select your university or institute.");
      return;
    }
    if (effectiveUniId === "__other__" && effectiveCustomUni.length < 3) {
      setQuestionIndex(2);
      setCustomPickerOpen(true);
      setSaveError("Enter your university or institute name.");
      return;
    }
    if (degreeChoice.length < 2) {
      setQuestionIndex(3);
      setSaveError("Tell us what degree you are studying.");
      return;
    }

    const fd = new FormData();
    fd.set("displayName", displayNameVal);
    fd.set("handle", handleVal);
    fd.set("universityId", effectiveUniId);
    fd.set("customUniversityName", effectiveCustomUni);
    fd.set("degreeProgram", degreeChoice);
    fd.set("intakeYear", yearChoice);

    setSavingProfile(true);
    try {
      const result = await saveQuickOnboardingAction({ ok: false }, fd);
      if (!result.ok) {
        setSavingProfile(false);
        setSaveError(result.error ?? "Check your profile details and retry.");
        if (result.fieldErrors?.displayName) setQuestionIndex(0);
        else if (result.fieldErrors?.handle) setQuestionIndex(1);
        else if (
          result.fieldErrors?.universityId ||
          result.fieldErrors?.customUniversityName
        ) {
          setQuestionIndex(2);
        } else if (result.fieldErrors?.degreeProgram) {
          setQuestionIndex(3);
        }
        return;
      }

      if (alreadyVerified) {
        window.location.assign("/?welcome=1");
        return;
      }

      setSavingProfile(false);
      setStage(3);
    } catch {
      setSavingProfile(false);
      setSaveError("Could not save your profile right now. Please try again.");
    }
  };

  // Stage 3 — Optional Student Mail OTP Verification
  const [otpRequestState, otpRequestAction, otpRequestPending] = useActionState(
    requestUniEmailOtpAction,
    INITIAL_OTP_STATE
  );
  const [otpVerifyState, otpVerifyAction, otpVerifyPending] = useActionState(
    verifyUniEmailOtpAction,
    INITIAL_OTP_STATE
  );
  const [regNo, setRegNo] = useState("");
  const [uniEmail, setUniEmail] = useState("");
  const [otpDigits, setOtpDigits] = useState(["", "", "", "", "", ""]);
  const otpSlotRefs = useRef<Array<HTMLInputElement | null>>([]);
  const [otpEditMode, setOtpEditMode] = useState(false);

  const otpSent =
    !otpEditMode &&
    (otpRequestState.step === "otp_sent" || otpVerifyState.step === "otp_sent") &&
    otpVerifyState.step !== "verified";

  useEffect(() => {
    if (otpRequestState.step === "otp_sent") {
      setOtpEditMode(false);
      setOtpDigits(["", "", "", "", "", ""]);
      requestAnimationFrame(() => otpSlotRefs.current[0]?.focus());
    }
  }, [otpRequestState]);

  useEffect(() => {
    if (otpVerifyState.step === "verified") {
      const timer = setTimeout(() => {
        window.location.assign("/?welcome=1");
      }, 650);
      return () => clearTimeout(timer);
    }
  }, [otpVerifyState.step]);

  const handleOtpSlotChange = (idx: number, raw: string) => {
    const clean = raw.replace(/\D/g, "");
    if (!clean) {
      setOtpDigits((prev) => {
        const next = [...prev];
        next[idx] = "";
        return next;
      });
      return;
    }
    if (clean.length > 2) {
      const chars = clean.slice(0, 6).split("");
      setOtpDigits(Array.from({ length: 6 }, (_, i) => chars[i] ?? ""));
      otpSlotRefs.current[Math.min(chars.length, 5)]?.focus();
      return;
    }
    const digit = clean.slice(-1);
    setOtpDigits((prev) => {
      const next = [...prev];
      next[idx] = digit;
      return next;
    });
    if (idx < 5) otpSlotRefs.current[idx + 1]?.focus();
  };

  const canVerifyByEmail = Boolean(
    resolvedUniversityRecord &&
      resolvedUniversityRecord.allowedEmailDomains.length > 0
  );

  return (
    <AuthSplitShell
      activeStage={stage}
      completedStages={stage === 3 ? [1, 2] : [1]}
      badgeText={stage === 2 ? "Profile Setup" : "Student Trust"}
      headline={
        stage === 2 ? "Tell us about you" : "Verify your student email"
      }
      subheadline={
        stage === 2
          ? "Five quick prompts — takes under 30 seconds."
          : "Verify instantly with your campus mailbox, or skip and finish anytime in settings."
      }
      onStageClick={(target) => {
        if (target === 2 && stage === 3 && !otpVerifyPending) {
          setStage(2);
        }
      }}
    >
      {stage === 2 ? (
        <div className="onboard-pane">
          <div className="auth-form-head">
            <p className="eyebrow">Step 2 of 3 · Profile details</p>
            <h1 className="auth-form-title">Set up your profile</h1>
          </div>

          {saveError && (
            <div className="account-alert account-alert--error" role="alert">
              {saveError}
            </div>
          )}

          {customPickerOpen ? (
            <div className="onboard-picker-card">
              <div className="onboard-picker-card__head">
                <p className="onboard-picker-card__title">
                  Find your university or institute
                </p>
                <button
                  type="button"
                  className="onboard-text-link"
                  onClick={() => {
                    setCustomPickerOpen(false);
                    setAnswers((prev) => {
                      const next = { ...prev };
                      delete next.university;
                      return next;
                    });
                  }}
                >
                  Back to quick picks
                </button>
              </div>

              {pickerError && (
                <div className="account-alert account-alert--error" role="alert">
                  {pickerError}
                </div>
              )}

              <div className="account-field">
                <label htmlFor="onboard-uni-select">University / institute *</label>
                <UniSelect
                  id="onboard-uni-select"
                  name="universityId"
                  value={pickerUniId}
                  onChange={(val) => {
                    setPickerUniId(val);
                    setPickerError(null);
                  }}
                  options={universityOptions}
                  placeholder="Search all 25+ campuses…"
                  searchable
                />
              </div>

              {pickerUniId === "__other__" && (
                <label className="account-field">
                  <span>Institute name *</span>
                  <input
                    type="text"
                    placeholder="e.g. Sri Lanka Institute of Advanced Technological Education"
                    maxLength={120}
                    value={pickerCustomName}
                    onChange={(e) => {
                      setPickerCustomName(e.target.value);
                      setPickerError(null);
                    }}
                  />
                </label>
              )}

              <div className="onboard-picker-card__actions">
                <button
                  type="button"
                  className="btn btn--primary account-btn-full"
                  onClick={confirmCustomPicker}
                >
                  Continue
                </button>
              </div>
            </div>
          ) : (
            <div className="onboard-qa">
              <SizeProvider size="default">
                <ShapeProvider defaultShape="rounded">
                  <AskUserQuestions
                    questions={questions}
                    currentIndex={questionIndex}
                    onCurrentIndexChange={handleQuestionIndexChange}
                    answers={answers}
                    onAnswersChange={handleAnswersChange}
                    showShortcuts={false}
                    onComplete={(finalAns) => {
                      void persistProfileAndProceed(finalAns);
                    }}
                  />
                </ShapeProvider>
              </SizeProvider>

              {questionIndex === 1 && handleDraft.length >= 3 && (
                <div className="onboard-handle-status" aria-live="polite">
                  {!HANDLE_REGEX.test(handleDraft) ? (
                    <span className="account-field__hint">
                      Use lowercase letters, numbers, or underscores only.
                    </span>
                  ) : RESERVED_HANDLES.has(handleDraft) ? (
                    <span className="account-field__error">
                      That username is reserved.
                    </span>
                  ) : handleStatus.checking ? (
                    <span className="account-field__hint">
                      Checking @{handleDraft} availability…
                    </span>
                  ) : handleStatus.available ? (
                    <span className="account-field__ok">
                      @{handleDraft} is available
                    </span>
                  ) : handleStatus.available === false ? (
                    <span className="account-field__error">
                      {handleStatus.reason ?? `@${handleDraft} is already taken.`}
                    </span>
                  ) : null}
                </div>
              )}

              {savingProfile && (
                <p className="onboard-saving-note">Saving your campus profile…</p>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="onboard-pane">
          <div className="auth-form-head">
            <p className="eyebrow">Step 3 of 3 · Student verification</p>
            <h1 className="auth-form-title">
              {otpVerifyState.step === "verified"
                ? "Student email verified!"
                : "Verify your student status"}
            </h1>
          </div>

          {otpVerifyState.step === "verified" ? (
            <div className="onboard-verify-done">
              <span className="onboard-verify-done__icon" aria-hidden="true">
                <Check size={24} strokeWidth={2.5} />
              </span>
              <p className="account-lead" style={{ textAlign: "center" }}>
                Your Verified Student badge, Campus Chat, and UniMe AI are now
                unlocked. Taking you home…
              </p>
            </div>
          ) : canVerifyByEmail && resolvedUniversityRecord ? (
            otpSent ? (
              <form action={otpVerifyAction} className="auth-form">
                <div className="onboard-otp-dest">
                  <Mail size={16} aria-hidden="true" />
                  <span>
                    Code sent to{" "}
                    <strong>
                      {otpVerifyState.maskedEmail ??
                        otpRequestState.maskedEmail ??
                        uniEmail}
                    </strong>
                  </span>
                  <button
                    type="button"
                    className="onboard-text-link"
                    onClick={() => setOtpEditMode(true)}
                  >
                    Change
                  </button>
                </div>

                {(otpVerifyState.error || otpRequestState.error) && (
                  <div className="account-alert account-alert--error" role="alert">
                    {otpVerifyState.error ?? otpRequestState.error}
                  </div>
                )}

                <input type="hidden" name="otp" value={otpDigits.join("")} />

                <div className="onboard-otp-slots" role="group" aria-label="6-digit code">
                  {otpDigits.map((d, i) => (
                    <input
                      key={i}
                      ref={(el) => {
                        otpSlotRefs.current[i] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      autoComplete={i === 0 ? "one-time-code" : "off"}
                      maxLength={6}
                      value={d}
                      placeholder="•"
                      onChange={(e) => handleOtpSlotChange(i, e.target.value)}
                      onFocus={(e) => e.currentTarget.select()}
                      className="verify-otp-slot"
                      data-filled={d ? "true" : undefined}
                      disabled={otpVerifyPending}
                      aria-label={`Digit ${i + 1}`}
                    />
                  ))}
                </div>

                <button
                  type="submit"
                  className="btn btn--primary auth-submit"
                  disabled={otpVerifyPending || otpDigits.join("").length < 6}
                >
                  {otpVerifyPending ? "Verifying…" : "Verify & go home"}
                </button>

                <button
                  type="button"
                  className="onboard-skip-btn"
                  onClick={() => window.location.assign("/?welcome=1")}
                >
                  Skip for now &amp; go home
                </button>
              </form>
            ) : (
              <form action={otpRequestAction} className="auth-form">
                <input
                  type="hidden"
                  name="universityId"
                  value={resolvedUniversityRecord.id}
                />

                <div className="onboard-uni-pill">
                  <ShieldCheck size={15} aria-hidden="true" />
                  <span>
                    {resolvedUniversityRecord.name} (
                    {resolvedUniversityRecord.allowedEmailDomains
                      .map((d) => `@${d}`)
                      .join(", ")}
                    )
                  </span>
                </div>

                {otpRequestState.error && (
                  <div className="account-alert account-alert--error" role="alert">
                    {otpRequestState.error}
                  </div>
                )}

                <label className="auth-field">
                  <span className="auth-field__label">
                    Student registration / index no
                  </span>
                  <div className="auth-field__row">
                    <input
                      type="text"
                      name="studentRegNo"
                      required
                      minLength={3}
                      maxLength={40}
                      placeholder="e.g. COHNDSE261F-022"
                      value={regNo}
                      onChange={(e) => setRegNo(e.target.value)}
                      autoCapitalize="characters"
                      autoCorrect="off"
                    />
                  </div>
                </label>

                <label className="auth-field">
                  <span className="auth-field__label">University student email</span>
                  <div className="auth-field__row">
                    <input
                      type="email"
                      name="uniEmail"
                      required
                      maxLength={160}
                      placeholder={`your_index@${resolvedUniversityRecord.allowedEmailDomains[0]}`}
                      value={uniEmail}
                      onChange={(e) => setUniEmail(e.target.value)}
                    />
                  </div>
                </label>

                <button
                  type="submit"
                  className="btn btn--primary auth-submit"
                  disabled={otpRequestPending}
                >
                  {otpRequestPending ? "Sending code…" : "Send 6-digit code"}
                </button>

                <button
                  type="button"
                  className="onboard-skip-btn"
                  onClick={() => window.location.assign("/?welcome=1")}
                >
                  Skip for now — verify later in Settings
                </button>
              </form>
            )
          ) : (
            <div className="onboard-manual-box">
              <p className="account-lead" style={{ textAlign: "center" }}>
                Your profile is saved! Since your institute uses manual Student ID
                verification, you can upload your ID anytime in Profile Settings.
              </p>
              <button
                type="button"
                className="btn btn--primary auth-submit"
                onClick={() => window.location.assign("/?welcome=1")}
              >
                <span>Finish &amp; explore UniMe</span>
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      )}
    </AuthSplitShell>
  );
}
