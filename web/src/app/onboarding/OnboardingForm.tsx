"use client";

import {
  startTransition,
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
  degreeProgramSchema,
  HANDLE_REGEX,
  intakeYearSchema,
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
import { placeholders } from "@/lib/placeholders";

type OnboardingFormProps = {
  profile: UserProfile;
  universities: University[];
  nextPath: string;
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
  nextPath,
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
        selectedIds: ["__other__"],
        otherText: profile.customUniversityName.trim(),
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
      return {
        universityId: pickedId,
        customUniversityName:
          pickedId === "__other__"
            ? (answers.university?.otherText ?? pickerCustomName).trim()
            : "",
      };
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
    const quickUnis: Array<{ id: string; title: string; description?: string }> =
      topUniversities.map((u) => ({
        id: u.id,
        title: u.name,
        description: u.shortName,
      }));

    if (
      pickerUniId &&
      pickerUniId !== "__more__" &&
      pickerUniId !== "__other__" &&
      !quickUnis.some((u) => u.id === pickerUniId)
    ) {
      const chosen = universities.find((u) => u.id === pickerUniId);
      if (chosen) {
        quickUnis.unshift({
          id: chosen.id,
          title: chosen.name,
          description: chosen.shortName,
        });
      }
    } else if (pickerUniId === "__other__" && pickerCustomName.trim()) {
      quickUnis.unshift({
        id: "__other__",
        title: pickerCustomName.trim(),
        description: "Custom institute",
      });
    }

    const uniOptions = [
      ...quickUnis,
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
        freeTextPlaceholder: placeholders.displayName,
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
        freeTextPlaceholder: placeholders.handle,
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
        otherPlaceholder: placeholders.degreeProgram,
        skippable: false,
        layout: "inline",
        chipPosition: "left",
      },
      {
        id: "intakeYear",
        title: "Which intake year started your degree?",
        options: INTAKE_YEARS.map((y) => ({ id: y, title: `${y} intake` })),
        allowOther: true,
        otherPlaceholder: placeholders.intakeYear,
        skippable: true,
        chipPosition: "left",
      },
    ];
  }, [topUniversities, pickerUniId, pickerCustomName, universities]);

  const handleAnswersChange = (next: Record<string, AskUserAnswer>) => {
    setAnswers(next);
    setSaveError(null);
    if (questionIndex !== 2 && next.university === answers.university) {
      return;
    }
    const uniChoice = next.university?.selectedIds?.[0];
    if (questionIndex === 2 && uniChoice === "__more__") {
      holdForMoreUniRef.current = true;
      setCustomPickerOpen(true);
    } else if (uniChoice && uniChoice !== "__more__") {
      holdForMoreUniRef.current = false;
      setCustomPickerOpen(false);
      setPickerUniId(uniChoice);
      if (uniChoice !== "__other__") {
        setPickerCustomName("");
      }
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
    holdForMoreUniRef.current = false;
    setAnswers((prev) => ({
      ...prev,
      university: {
        questionId: "university",
        selectedIds: [pickerUniId],
        otherText:
          pickerUniId === "__other__" ? pickerCustomName.trim() : undefined,
        skipped: false,
      },
    }));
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
      effectiveUniId === "__other__"
        ? (finalAnswers.university?.otherText ?? pickerCustomName).trim()
        : "";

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
    const degree = degreeProgramSchema.safeParse(degreeChoice);
    if (!degree.success) {
      setQuestionIndex(3);
      setSaveError(degree.error.issues[0].message);
      return;
    }
    const year = intakeYearSchema.safeParse(yearChoice);
    if (!year.success) {
      setQuestionIndex(4);
      setSaveError(year.error.issues[0].message);
      return;
    }

    const fd = new FormData();
    fd.set("displayName", displayNameVal);
    fd.set("handle", handleVal);
    fd.set("universityId", effectiveUniId);
    fd.set("customUniversityName", effectiveCustomUni);
    fd.set("degreeProgram", degreeChoice);
    // Skipping a question is not a request to erase an existing year.
    if (yearChoice) fd.set("intakeYear", yearChoice);

    setSavingProfile(true);
    try {
      const result = await saveQuickOnboardingAction({ ok: false }, fd);
      if (!result.ok) {
        setSavingProfile(false);
        const fields = result.fieldErrors ?? {};
        const questionsByField = {
          displayName: 0, handle: 1, universityId: 2, customUniversityName: 2,
          degreeProgram: 3, intakeYear: 4,
        };
        const invalid = Object.entries(questionsByField).find(([field]) => fields[field]);
        if (invalid) setQuestionIndex(invalid[1]);
        setSaveError(invalid ? fields[invalid[0]] : result.error ?? "Check your profile details and retry.");
        return;
      }

      if (alreadyVerified) {
        window.location.assign(nextPath);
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
  // A single result owns the step, destination and errors. Resends must not
  // resurrect the last verification failure or the old masked address.
  const [otpState, otpAction, otpPending] = useActionState<UniEmailOtpState, FormData | null>(
    async (previous, data) => {
      if (!data) return INITIAL_OTP_STATE;
      try {
        return data.has("otp")
          ? await verifyUniEmailOtpAction(previous, data)
          : await requestUniEmailOtpAction(INITIAL_OTP_STATE, data);
      } catch {
        return {
          ok: false,
          step: previous.step,
          maskedEmail: previous.maskedEmail,
          error: "Could not reach the verification service. Please try again.",
        };
      }
    },
    INITIAL_OTP_STATE
  );
  const [regNo, setRegNo] = useState("");
  const [uniEmail, setUniEmail] = useState("");
  const [otpDigits, setOtpDigits] = useState(["", "", "", "", "", ""]);
  const otpSlotRefs = useRef<Array<HTMLInputElement | null>>([]);
  const otpFormRef = useRef<HTMLFormElement>(null);
  const [edited, setEdited] = useState<Record<string, boolean>>({});
  const otpSent = otpState.step === "otp_sent";
  const errors = otpState.fieldErrors ?? {};
  const regError = !edited.studentRegNo && errors.studentRegNo;
  const emailError = !edited.uniEmail && errors.uniEmail;
  const codeError = !edited.otp && errors.otp;

  const resetVerification = () => {
    startTransition(() => otpAction(null));
  };

  useEffect(() => {
    setEdited({});
    setOtpDigits(["", "", "", "", "", ""]);
    if (otpState.step === "verified") {
      const timer = setTimeout(() => window.location.assign(nextPath), 650);
      return () => clearTimeout(timer);
    }
    if (otpState.step === "otp_sent") {
      otpSlotRefs.current[0]?.focus();
      return;
    }
    const fields = otpState.fieldErrors;
    const selector = fields?.universityId
      ? "[data-change-campus]"
      : fields?.studentRegNo
        ? '[name="studentRegNo"]'
        : fields?.uniEmail
          ? '[name="uniEmail"]'
          : '[role="alert"]';
    otpFormRef.current?.querySelector<HTMLElement>(selector)?.focus();
  }, [otpState, nextPath]);

  const handleOtpSlotChange = (idx: number, raw: string) => {
    if (codeError) setEdited({ otp: true });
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
        if (target === 2 && stage === 3 && !otpPending && otpState.step !== "verified") {
          resetVerification();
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
                    holdForMoreUniRef.current = false;
                    setPickerError(null);
                    setCustomPickerOpen(false);
                    setAnswers((prev) => {
                      if (prev.university?.selectedIds?.[0] !== "__more__") {
                        return prev;
                      }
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
                  placeholder={placeholders.university}
                  searchable
                />
              </div>

              {pickerUniId === "__other__" && (
                <label className="account-field">
                  <span>Institute name *</span>
                  <input
                    type="text"
                    placeholder={placeholders.universityName}
                    maxLength={120}
                    value={pickerCustomName}
                    onChange={(e) => {
                      setPickerCustomName(e.target.value);
                      setPickerError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        confirmCustomPicker();
                      }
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
              {otpState.step === "verified"
                ? "Student email verified!"
                : "Verify your student status"}
            </h1>
          </div>

          {otpState.step === "verified" ? (
            <div className="onboard-verify-done">
              <span className="onboard-verify-done__icon" aria-hidden="true">
                <Check size={24} strokeWidth={2.5} />
              </span>
              <p className="account-lead" style={{ textAlign: "center" }}>
                Your Verified Student badge, Campus Chat, and UniMe AI are now
                unlocked. Continuing…
              </p>
            </div>
          ) : canVerifyByEmail && resolvedUniversityRecord ? (
            otpSent ? (
              <form ref={otpFormRef} action={otpAction} className="auth-form">
                <div className="onboard-otp-dest">
                  <Mail size={16} aria-hidden="true" />
                  <span>
                    Code sent to{" "}
                    <strong>{otpState.maskedEmail ?? uniEmail}</strong>
                  </span>
                  <button
                    type="button"
                    className="onboard-text-link"
                    disabled={otpPending}
                    onClick={resetVerification}
                  >
                    Change
                  </button>
                </div>

                {otpState.error && (
                  <div className="account-alert account-alert--error" role="alert">
                    {otpState.error}
                  </div>
                )}

                <input type="hidden" name="otp" value={otpDigits.join("")} />

                <div
                  className="onboard-otp-slots verify-otp-group"
                  data-invalid={codeError ? "true" : undefined}
                  role="group"
                  aria-label="6-digit code"
                >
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
                      placeholder={placeholders.otpDigit}
                      onChange={(e) => handleOtpSlotChange(i, e.target.value)}
                      onFocus={(e) => e.currentTarget.select()}
                      className="verify-otp-slot"
                      data-filled={d ? "true" : undefined}
                      disabled={otpPending}
                      aria-label={`Digit ${i + 1}`}
                      aria-invalid={Boolean(codeError) || undefined}
                      aria-describedby={codeError ? "onboard-code-error" : undefined}
                    />
                  ))}
                </div>
                {codeError && (
                  <small id="onboard-code-error" className="account-field__error" role="alert">
                    {codeError}
                  </small>
                )}

                <button
                  type="submit"
                  className="btn btn--primary auth-submit"
                  disabled={otpPending || otpDigits.join("").length < 6}
                >
                  {otpPending ? "Verifying…" : "Verify & continue"}
                </button>

                <button
                  type="button"
                  className="onboard-skip-btn"
                  onClick={() => window.location.assign(nextPath)}
                >
                  Skip for now &amp; continue
                </button>
              </form>
            ) : (
              <form ref={otpFormRef} action={otpAction} className="auth-form">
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

                {errors.universityId && (
                  <div className="account-alert account-alert--error">
                    <span id="onboard-campus-error" role="alert">{errors.universityId}</span>{" "}
                    <button
                      type="button"
                      className="onboard-text-link"
                      data-change-campus
                      aria-describedby="onboard-campus-error"
                      disabled={otpPending}
                      onClick={() => {
                        resetVerification();
                        setQuestionIndex(2);
                        setStage(2);
                      }}
                    >
                      Change university
                    </button>
                  </div>
                )}

                {otpState.error && !otpState.fieldErrors && (
                  <div className="account-alert account-alert--error" role="alert" tabIndex={-1}>
                    {otpState.error}
                  </div>
                )}

                <label className="auth-field" data-state={regError ? "invalid" : undefined}>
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
                      placeholder={placeholders.studentRegNo}
                      value={regNo}
                      onChange={(e) => {
                        setRegNo(e.target.value);
                        if (regError) setEdited((prev) => ({ ...prev, studentRegNo: true }));
                      }}
                      disabled={otpPending}
                      aria-invalid={Boolean(regError) || undefined}
                      aria-describedby={regError ? "onboard-reg-error" : undefined}
                      autoCapitalize="characters"
                      autoCorrect="off"
                    />
                  </div>
                </label>
                {regError && (
                  <small id="onboard-reg-error" className="account-field__error" role="alert">
                    {regError}
                  </small>
                )}

                <label className="auth-field" data-state={emailError ? "invalid" : undefined}>
                  <span className="auth-field__label">University student email</span>
                  <div className="auth-field__row">
                    <input
                      type="email"
                      name="uniEmail"
                      required
                      maxLength={160}
                      placeholder={placeholders.universityEmail(resolvedUniversityRecord.allowedEmailDomains[0])}
                      value={uniEmail}
                      onChange={(e) => {
                        setUniEmail(e.target.value);
                        if (emailError) setEdited((prev) => ({ ...prev, uniEmail: true }));
                      }}
                      disabled={otpPending}
                      aria-invalid={Boolean(emailError) || undefined}
                      aria-describedby={emailError ? "onboard-email-error" : undefined}
                    />
                  </div>
                </label>
                {emailError && (
                  <small id="onboard-email-error" className="account-field__error" role="alert">
                    {emailError}
                  </small>
                )}

                <button
                  type="submit"
                  className="btn btn--primary auth-submit"
                  disabled={otpPending}
                >
                  {otpPending ? "Sending code…" : "Send 6-digit code"}
                </button>

                <button
                  type="button"
                  className="onboard-skip-btn"
                  onClick={() => window.location.assign(nextPath)}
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
                onClick={() => window.location.assign(nextPath)}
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
