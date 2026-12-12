"use client";

import gsap from "gsap";
import { Check, Mail, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import LiquidLensSync from "@/components/LiquidLensSync";
import StudentAvatar from "@/components/StudentAvatar";
import UniSelect, { type SelectOption } from "@/components/UniSelect";
import SuggestInput from "@/components/SuggestInput";
import { DEGREE_SUGGESTIONS, FACULTY_SUGGESTIONS } from "@/lib/data/academics";
import { shakeElements } from "@/lib/motion/shake";
import { validateRequiredProfileFields } from "@/lib/validators/profile";
import type { StudentVerification, University, UserProfile } from "@/db/schema";
import {
  autoVerifyUniEmailOtpAction,
  deleteAccountAction,
  requestUniEmailOtpAction,
  submitStudentIdVerificationAction,
  updateProfileAction,
  verifyUniEmailOtpAction,
  type ActionState,
  type UniEmailOtpState,
} from "./actions";
import { placeholders } from "@/lib/placeholders";
import { ID_PHOTO_TYPES, MAX_ID_BYTES } from "@/lib/verification/proof-file";

type ProfileSettingsClientProps = {
  email: string;
  profile: UserProfile;
  latestVerification: StudentVerification | null;
  universities: University[];
  welcome?: boolean;
};

const INITIAL_STATE: ActionState = { ok: false };
const INITIAL_OTP_STATE: UniEmailOtpState = { ok: false, step: "form" };

export default function ProfileSettingsClient({
  email,
  profile,
  latestVerification,
  universities,
  welcome,
}: ProfileSettingsClientProps) {
  const [profileState, profileAction, profilePending] = useActionState(
    updateProfileAction,
    INITIAL_STATE
  );
  const [verifyState, verifyAction, verifyPending] = useActionState(
    submitStudentIdVerificationAction,
    INITIAL_STATE
  );
  const [otpRequestState, otpRequestAction, otpRequestPending] = useActionState(
    requestUniEmailOtpAction,
    INITIAL_OTP_STATE
  );
  const [otpVerifyState, otpVerifyAction, otpVerifyPending] = useActionState(
    verifyUniEmailOtpAction,
    INITIAL_OTP_STATE
  );

  const router = useRouter();
  const [verifyTab, setVerifyTab] = useState<"email_otp" | "id_card">(
    profile.customUniversityName && !profile.universityId ? "id_card" : "email_otp"
  );
  const [otpUni, setOtpUni] = useState(profile.universityId ?? "");
  const [otpRegNo, setOtpRegNo] = useState("");
  const [otpEmail, setOtpEmail] = useState("");
  const [otpDigits, setOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const otpSlotRefs = useRef<Array<HTMLInputElement | null>>([]);
  const otpSlotsWrapRef = useRef<HTMLDivElement>(null);
  const otpIconRef = useRef<HTMLDivElement>(null);
  const otpSilentCacheRef = useRef<{ code: string; result: UniEmailOtpState } | null>(null);
  const otpAutoCheckIdRef = useRef(0);
  const otpSuccessTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isClient, setIsClient] = useState(false);
  const [otpClientError, setOtpClientError] = useState<string | null>(null);
  const [otpResetToForm, setOtpResetToForm] = useState(false);
  const [otpSuccessAnim, setOtpSuccessAnim] = useState(false);
  const [otpAutoVerified, setOtpAutoVerified] = useState<{ message: string } | null>(null);

  useEffect(() => {
    setIsClient(true);
    return () => {
      if (otpSuccessTimerRef.current) clearTimeout(otpSuccessTimerRef.current);
    };
  }, []);
  const [cooldownLeftSec, setCooldownLeftSec] = useState(0);

  const otpUniOptions = useMemo<SelectOption[]>(
    () =>
      universities
        .filter((uni) => uni.allowedEmailDomains.length > 0)
        .map((uni) => ({
          value: uni.id,
          label: uni.name,
          badge: uni.shortName,
          keywords: `${uni.slug} ${uni.allowedEmailDomains.join(" ")}`,
        })),
    [universities]
  );

  const selectedOtpUni = useMemo(
    () => universities.find((u) => u.id === otpUni) ?? null,
    [universities, otpUni]
  );

  useEffect(() => {
    if (otpRequestState.step === "otp_sent") {
      setOtpResetToForm(false);
      setOtpClientError(null);
      setOtpSuccessAnim(false);
      otpSilentCacheRef.current = null;
      otpAutoCheckIdRef.current += 1;
      setOtpDigits(["", "", "", "", "", ""]);
      requestAnimationFrame(() => otpSlotRefs.current[0]?.focus());
    }
  }, [otpRequestState]);

  const triggerOtpSuccessCelebration = useCallback(
    (message: string) => {
      if (otpSuccessTimerRef.current) {
        clearTimeout(otpSuccessTimerRef.current);
      }
      setOtpClientError(null);
      setOtpSuccessAnim(true);

      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const slots = otpSlotRefs.current.filter(
          (el): el is HTMLInputElement => Boolean(el)
        );
        if (slots.length > 0) {
          gsap.killTweensOf(slots);
          gsap.fromTo(
            slots,
            { y: 0, scale: 1 },
            {
              keyframes: [
                { y: -7, scale: 1.09, duration: 0.16, ease: "power2.out" },
                { y: 0, scale: 1, duration: 0.22, ease: "back.out(2.2)" },
              ],
              stagger: 0.045,
              clearProps: "transform",
            }
          );
        }
        if (otpIconRef.current) {
          gsap.killTweensOf(otpIconRef.current);
          gsap.fromTo(
            otpIconRef.current,
            { scale: 0.55 },
            { scale: 1, duration: 0.45, ease: "back.out(2.4)", clearProps: "transform" }
          );
        }
      }

      otpSuccessTimerRef.current = setTimeout(() => {
        setOtpAutoVerified({ message });
        setOtpSuccessAnim(false);
        window.dispatchEvent(new Event("unime:profile-updated"));
        router.refresh();
      }, 1250);
    },
    [router]
  );

  useEffect(() => {
    if (otpVerifyState.step === "verified") {
      if (!otpSuccessAnim && !otpAutoVerified) {
        triggerOtpSuccessCelebration(
          otpVerifyState.message ??
            "Student email verified! Your Verified Student badge, Campus Chat, and UniMe AI are now unlocked."
        );
      }
      return;
    }
    if (otpVerifyState.fieldErrors?.otp || otpVerifyState.error) {
      shakeElements([otpSlotsWrapRef.current], { focusFirst: false });
    }
  }, [otpVerifyState, otpSuccessAnim, otpAutoVerified, triggerOtpSuccessCelebration]);

  const otpCodeValue = otpDigits.join("");

  const handleOtpDigitChange = (index: number, raw: string) => {
    setOtpClientError(null);
    const cleaned = raw.replace(/\D/g, "");
    if (!cleaned) {
      setOtpDigits((prev) => {
        const next = [...prev];
        next[index] = "";
        return next;
      });
      return;
    }

    // Full-code autofill (e.g. one-time-code) or multi-digit paste
    if (cleaned.length > 2) {
      const chars = cleaned.slice(0, 6).split("");
      setOtpDigits(Array.from({ length: 6 }, (_, i) => chars[i] ?? ""));
      otpSlotRefs.current[Math.min(chars.length, 5)]?.focus();
      return;
    }

    const digit = cleaned.slice(-1);
    setOtpDigits((prev) => {
      const next = [...prev];
      next[index] = digit;
      return next;
    });
    if (index < 5) {
      otpSlotRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpSlotKeyDown = (
    index: number,
    event: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (event.key === "Backspace") {
      setOtpClientError(null);
      if (otpDigits[index]) {
        event.preventDefault();
        setOtpDigits((prev) => {
          const next = [...prev];
          next[index] = "";
          return next;
        });
      } else if (index > 0) {
        event.preventDefault();
        setOtpDigits((prev) => {
          const next = [...prev];
          next[index - 1] = "";
          return next;
        });
        otpSlotRefs.current[index - 1]?.focus();
      }
    } else if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault();
      otpSlotRefs.current[index - 1]?.focus();
    } else if (event.key === "ArrowRight" && index < 5) {
      event.preventDefault();
      otpSlotRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpPaste = (event: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    event.preventDefault();
    setOtpClientError(null);
    const chars = pasted.split("");
    setOtpDigits(Array.from({ length: 6 }, (_, i) => chars[i] ?? ""));
    otpSlotRefs.current[Math.min(chars.length, 5)]?.focus();
  };

  const handleOtpVerifySubmit = (event: React.FormEvent<HTMLFormElement>) => {
    if (otpSuccessAnim) {
      event.preventDefault();
      return;
    }
    if (otpCodeValue.length < 6) {
      event.preventDefault();
      setOtpClientError("Enter all 6 digits from your verification email.");
      const firstEmptyIdx = otpDigits.findIndex((d) => !d);
      const targetSlot =
        otpSlotRefs.current[firstEmptyIdx >= 0 ? firstEmptyIdx : 0];
      shakeElements([otpSlotsWrapRef.current], { focusFirst: false });
      targetSlot?.focus();
      return;
    }
    const cached = otpSilentCacheRef.current;
    if (cached && cached.code === otpCodeValue && !cached.result.ok) {
      event.preventDefault();
      setOtpClientError(
        cached.result.fieldErrors?.otp ??
          cached.result.error ??
          "Incorrect verification code."
      );
      shakeElements([otpSlotsWrapRef.current], { focusFirst: false });
      return;
    }
    setOtpClientError(null);
  };

  useEffect(() => {
    const until = otpRequestState.cooldownUntil;
    if (!until) {
      setCooldownLeftSec(0);
      return;
    }
    const tick = () => {
      const rem = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      setCooldownLeftSec(rem);
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [otpRequestState.cooldownUntil]);

  const isEmailVerified =
    profile.verificationStatus === "verified" ||
    Boolean(otpAutoVerified) ||
    (otpVerifyState.step === "verified" && !otpSuccessAnim);

  const hasSentOtp =
    !isEmailVerified &&
    (otpRequestState.step === "otp_sent" || otpVerifyState.step === "otp_sent");

  const showOtpCodeStep = (!otpResetToForm && hasSentOtp) || otpSuccessAnim;

  // Silent auto-verification when all 6 digits are entered:
  // if correct -> green GSAP celebration & auto-verify; if wrong -> stay silent until "Verify email" click.
  useEffect(() => {
    if (!showOtpCodeStep || otpSuccessAnim || otpVerifyPending) return;
    if (otpCodeValue.length !== 6) return;
    if (otpSilentCacheRef.current?.code === otpCodeValue) return;

    const checkId = ++otpAutoCheckIdRef.current;
    const timer = setTimeout(async () => {
      try {
        const res = await autoVerifyUniEmailOtpAction(otpCodeValue);
        if (otpAutoCheckIdRef.current !== checkId) return;
        if (res.ok && res.step === "verified") {
          triggerOtpSuccessCelebration(
            res.message ??
              "Student email verified! Your Verified Student badge, Campus Chat, and UniMe AI are now unlocked."
          );
        } else {
          otpSilentCacheRef.current = { code: otpCodeValue, result: res };
        }
      } catch {
        /* ignore transient errors; manual submit still works */
      }
    }, 120);

    return () => clearTimeout(timer);
  }, [
    otpCodeValue,
    showOtpCodeStep,
    otpSuccessAnim,
    otpVerifyPending,
    triggerOtpSuccessCelebration,
  ]);

  const closeOtpModal = useCallback(() => {
    if (otpVerifyPending || otpRequestPending || otpSuccessAnim) return;
    setOtpClientError(null);
    setOtpResetToForm(true);
  }, [otpVerifyPending, otpRequestPending, otpSuccessAnim]);

  useEffect(() => {
    if (!showOtpCodeStep) {
      delete document.documentElement.dataset.otpModal;
      return;
    }

    document.documentElement.dataset.otpModal = "open";
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeOtpModal();
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      delete document.documentElement.dataset.otpModal;
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [showOtpCodeStep, closeOtpModal]);

  const activeMaskedEmail =
    otpVerifyState.maskedEmail ?? otpRequestState.maskedEmail;
  const activeOtpUniName =
    otpVerifyState.universityName ??
    otpRequestState.universityName ??
    selectedOtpUni?.name;

  const [handle, setHandle] = useState(profile.handle ?? "");
  const [displayName, setDisplayName] = useState(profile.displayName ?? "");
  const [selectedUni, setSelectedUni] = useState(
    profile.universityId ?? (profile.customUniversityName ? "__other__" : "")
  );
  const [customUni, setCustomUni] = useState(profile.customUniversityName ?? "");
  const [degreeProgram, setDegreeProgram] = useState(profile.degreeProgram ?? "");
  const [clientProfileErrors, setClientProfileErrors] = useState<Record<string, string>>({});
  const [profileGuardError, setProfileGuardError] = useState<string | null>(null);

  const profileHandleRef = useRef<HTMLLabelElement>(null);
  const profileNameRef = useRef<HTMLLabelElement>(null);
  const profileUniRef = useRef<HTMLDivElement>(null);
  const profileCustomUniRef = useRef<HTMLLabelElement>(null);
  const profileDegreeRef = useRef<HTMLLabelElement>(null);

  const mergedProfileErrors = useMemo(
    () => ({ ...(profileState.fieldErrors ?? {}), ...clientProfileErrors }),
    [profileState.fieldErrors, clientProfileErrors]
  );

  const clearProfileFieldError = useCallback((key: string) => {
    setClientProfileErrors((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  const getProfileFieldElement = useCallback((key: string): HTMLElement | null => {
    switch (key) {
      case "handle":
        return profileHandleRef.current;
      case "displayName":
        return profileNameRef.current;
      case "universityId":
        return profileUniRef.current;
      case "customUniversityName":
        return profileCustomUniRef.current;
      case "degreeProgram":
        return profileDegreeRef.current;
      default:
        return null;
    }
  }, []);

  useEffect(() => {
    if (!profileState.fieldErrors) return;
    const targets = Object.keys(profileState.fieldErrors).map(getProfileFieldElement);
    shakeElements(targets);
  }, [profileState, getProfileFieldElement]);

  const handleProfileFormSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    const errs = validateRequiredProfileFields({
      handle,
      displayName,
      universityId: selectedUni,
      customUniversityName: customUni,
      degreeProgram,
    });
    if (Object.keys(errs).length > 0) {
      event.preventDefault();
      setClientProfileErrors(errs);
      setProfileGuardError(
        "Please fill in Username, Display name, University, and Degree program before saving."
      );
      shakeElements(Object.keys(errs).map(getProfileFieldElement));
      return;
    }
    setClientProfileErrors({});
    setProfileGuardError(null);
  };

  const [contactPreference, setContactPreference] = useState<string>(
    profile.contactPreference
  );

  const [verifyUni, setVerifyUni] = useState(
    profile.universityId ?? (profile.customUniversityName ? "__other__" : "")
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

  const contactOptions = useMemo<SelectOption[]>(
    () => [
      { value: "in_app", label: "In-app inquiries only", badge: "Private" },
      {
        value: "whatsapp_on_accept",
        label: "Share WhatsApp only after I accept",
        badge: "Opt-in",
      },
    ],
    []
  );
  const [verifyCustomUni, setVerifyCustomUni] = useState(
    profile.customUniversityName ?? ""
  );
  const [uploadStatus, setUploadStatus] = useState<{
    uploading: boolean;
    error?: string;
    fileName?: string;
    objectPath?: string;
  }>({ uploading: false });
  const uploadAttempt = useRef(0);
  const proofObjectKey = uploadStatus.objectPath ?? "";
  const photoError = uploadStatus.error ?? (
    !proofObjectKey && !uploadStatus.uploading ? verifyState.fieldErrors?.proofObjectKey : undefined
  );

  useEffect(() => {
    if (verifyState.ok || verifyState.fieldErrors?.proofObjectKey) {
      uploadAttempt.current++;
      setUploadStatus({ uploading: false });
    }
  }, [verifyState]);

  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const attempt = ++uploadAttempt.current;
    const file = event.currentTarget.files?.[0];
    // The native picker is not submitted. Clear it so even the same file can
    // be retried, and drop the old key before validation or asynchronous work.
    event.currentTarget.value = "";
    setUploadStatus({ uploading: Boolean(file) });
    if (!file) return;

    if (!ID_PHOTO_TYPES.has(file.type)) {
      setUploadStatus({ uploading: false, error: "Use a JPEG, PNG, or WebP image." });
      return;
    }
    if (!file.size || file.size > MAX_ID_BYTES) {
      setUploadStatus({ uploading: false, error: "Use a non-empty image of 5 MB or less." });
      return;
    }

    try {
      const body = new FormData();
      body.set("file", file);

      const response = await fetch("/api/verification/upload", {
        method: "POST",
        body,
      });
      const result = (await response.json()) as {
        ok: boolean;
        objectPath?: string;
        error?: string;
      };

      if (attempt !== uploadAttempt.current) return;
      if (!response.ok || !result.ok || !result.objectPath) {
        setUploadStatus({ uploading: false, error: result.error ?? "Upload failed." });
        return;
      }
      setUploadStatus({ uploading: false, fileName: file.name, objectPath: result.objectPath });
    } catch {
      if (attempt === uploadAttempt.current) {
        setUploadStatus({ uploading: false, error: "Upload failed. Please try again." });
      }
    }
  };

  const badgeLabel =
    profile.verificationStatus === "verified"
      ? "Verified student"
      : profile.verificationStatus === "pending"
        ? "Verification pending"
        : "Unverified";

  return (
    <div className="account-stack profile-glass-frame">
      <LiquidLensSync />
      {welcome && (
        <div className="account-alert account-alert--ok" role="status">
          Welcome to UniMe! Your student profile is live
          {profile.handle ? ` at /u/${profile.handle}` : ""}.
        </div>
      )}

      {/* Summary header */}
      <section
        className="account-card account-summary profile-glass-card lg-glass"
        data-glass=""
        data-lg-refraction="28"
        data-lg-bezel="26"
        data-lg-blur="6"
        data-lg-saturation="1.9"
      >
        <div className="account-summary__identity">
          <StudentAvatar
            avatarUrl={profile.avatarUrl}
            avatarSeed={profile.avatarSeed}
            displayName={profile.displayName}
            size={68}
          />
          <div>
            <div className="account-summary__title-row">
              <h1 className="account-title account-title--sm">{profile.displayName}</h1>
              <span className={`verify-pill verify-pill--${profile.verificationStatus}`}>
                {badgeLabel}
              </span>
            </div>
            <p className="account-muted">
              {profile.handle ? `@${profile.handle} · ` : ""}
              {email}
            </p>
          </div>
        </div>
        {profile.handle && (
          <Link className="btn btn--secondary" href={`/u/${profile.handle}`}>
            View public card ↗
          </Link>
        )}
      </section>

      {/* Verification section */}
      <section
        className="account-card verify-card profile-glass-card lg-glass"
        aria-labelledby="verification-h"
        data-glass=""
        data-lg-refraction="28"
        data-lg-bezel="26"
        data-lg-blur="6"
        data-lg-saturation="1.9"
      >
        <div className="verify-card__head">
          <div>
            <p className="eyebrow">Campus trust</p>
            <h2 id="verification-h" className="account-section-title">
              Student verification
            </h2>
          </div>
          {profile.verificationStatus !== "verified" &&
            otpVerifyState.step !== "verified" &&
            profile.verificationStatus !== "pending" && (
              <span className="verify-step-tag">
                {verifyTab === "email_otp"
                  ? showOtpCodeStep
                    ? "Step 2 / 2 · Enter code"
                    : "Step 1 / 2 · Campus mail"
                  : "Moderator review"}
              </span>
            )}
        </div>

        {isEmailVerified ? (
          <div className="account-alert account-alert--ok">
            {otpAutoVerified?.message ??
              otpVerifyState.message ??
              "Your student status is verified. You have full access to Campus Chat, UniMe AI, and verified student modules."}
          </div>
        ) : profile.verificationStatus === "pending" ? (
          <div className="account-alert account-alert--warn">
            Your student ID photo is waiting for review. We remove the photo after review and activate your badge if approved.
          </div>
        ) : (
          <>
            <p className="account-lead">
              Confirm your university enrollment to unlock Campus Chat and verified student tools.
            </p>

            <div className="verify-switch" role="tablist" aria-label="Verification method">
              <button
                type="button"
                role="tab"
                aria-selected={verifyTab === "email_otp"}
                className="verify-switch__btn"
                data-active={verifyTab === "email_otp"}
                onClick={() => setVerifyTab("email_otp")}
              >
                <span className="verify-switch__title">Student email</span>
                <span className="verify-switch__sub">Instant · 6-digit code</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={verifyTab === "id_card"}
                className="verify-switch__btn"
                data-active={verifyTab === "id_card"}
                onClick={() => setVerifyTab("id_card")}
              >
                <span className="verify-switch__title">Student ID card</span>
                <span className="verify-switch__sub">Manual · Photo review</span>
              </button>
            </div>

            {verifyTab === "email_otp" ? (
              <>
                {otpRequestState.error && !showOtpCodeStep && (
                  <div className="account-alert account-alert--error" role="alert">
                    {otpRequestState.error}
                  </div>
                )}

                {hasSentOtp && otpResetToForm && (
                  <div className="verify-otp-reopen" role="status">
                    <span>
                      Code sent to <strong>{activeMaskedEmail ?? "your student mailbox"}</strong>.
                    </span>
                    <button
                      type="button"
                      className="verify-text-btn"
                      onClick={() => {
                        setOtpClientError(null);
                        setOtpResetToForm(false);
                        requestAnimationFrame(() => otpSlotRefs.current[0]?.focus());
                      }}
                    >
                      Enter code →
                    </button>
                  </div>
                )}

                <form action={otpRequestAction} className="account-form">
                    <div className="account-grid-2">
                      <div
                        className="account-field"
                        data-invalid={Boolean(otpRequestState.fieldErrors?.universityId) ? "true" : undefined}
                      >
                        <label htmlFor="otp-university">University / institute *</label>
                        <UniSelect
                          id="otp-university"
                          name="universityId"
                          value={otpUni}
                          onChange={setOtpUni}
                          options={otpUniOptions}
                          placeholder={placeholders.university}
                          searchable
                          required
                          invalid={Boolean(otpRequestState.fieldErrors?.universityId)}
                        />
                        {otpRequestState.fieldErrors?.universityId ? (
                          <small className="account-field__error">
                            {otpRequestState.fieldErrors.universityId}
                          </small>
                        ) : selectedOtpUni ? (
                          <small className="account-field__hint verify-domains-hint">
                            Domains:{" "}
                            {selectedOtpUni.allowedEmailDomains.map((d) => (
                              <code key={d} className="verify-domain-code">
                                @{d}
                              </code>
                            ))}
                          </small>
                        ) : (
                          <small className="account-field__hint">
                            Not listed? Switch to the Student ID card tab.
                          </small>
                        )}
                      </div>

                      <label
                        className="account-field"
                        data-invalid={Boolean(otpRequestState.fieldErrors?.studentRegNo) ? "true" : undefined}
                      >
                        <span>Registration / index number *</span>
                        <input
                          type="text"
                          name="studentRegNo"
                          required
                          minLength={3}
                          maxLength={40}
                          value={otpRegNo}
                          onChange={(e) => setOtpRegNo(e.target.value)}
                          autoCapitalize="characters"
                          autoCorrect="off"
                          placeholder={placeholders.studentRegNo}
                        />
                        {otpRequestState.fieldErrors?.studentRegNo ? (
                          <small className="account-field__error">
                            {otpRequestState.fieldErrors.studentRegNo}
                          </small>
                        ) : (
                          <small className="account-field__hint">
                            Matched against your email and stored as a one-way hash.
                          </small>
                        )}
                      </label>
                    </div>

                    <label
                      className="account-field"
                      data-invalid={Boolean(otpRequestState.fieldErrors?.uniEmail) ? "true" : undefined}
                    >
                      <span>University student email *</span>
                      <input
                        type="email"
                        name="uniEmail"
                        required
                        maxLength={160}
                        value={otpEmail}
                        onChange={(e) => setOtpEmail(e.target.value)}
                        placeholder={placeholders.universityEmail(selectedOtpUni?.allowedEmailDomains[0])}
                      />
                      {otpRequestState.fieldErrors?.uniEmail ? (
                        <small className="account-field__error">
                          {otpRequestState.fieldErrors.uniEmail}
                        </small>
                      ) : (
                        <small className="account-field__hint">
                          Works with Outlook / Microsoft 365 and Google Workspace mailboxes. Never shown publicly.
                        </small>
                      )}
                    </label>

                    <div className="account-form__actions">
                      <button
                        type="submit"
                        className="btn btn--primary"
                        disabled={otpRequestPending || cooldownLeftSec > 0}
                      >
                        {otpRequestPending
                          ? "Sending code…"
                          : cooldownLeftSec > 0
                            ? `Resend in ${cooldownLeftSec}s`
                            : "Send 6-digit code"}
                      </button>
                    </div>
                  </form>
              </>
            ) : (
              <>
                {latestVerification?.status === "rejected" && (
                  <div className="account-alert account-alert--error" role="alert">
                    Previous verification was rejected
                    {latestVerification.rejectionReason
                      ? `: ${latestVerification.rejectionReason}`
                      : "."}{" "}
                    You can submit a clearer photo below.
                  </div>
                )}

                {verifyState.error && (
                  <div className="account-alert account-alert--error" role="alert">
                    {verifyState.error}
                  </div>
                )}
                {verifyState.message && (
                  <div className="account-alert account-alert--ok" role="status">
                    {verifyState.message}
                  </div>
                )}

                <form action={verifyAction} className="account-form">
              <input type="hidden" name="proofObjectKey" value={proofObjectKey} />

              <div className="account-grid-2">
                <div
                  className="account-field"
                  data-invalid={Boolean(verifyState.fieldErrors?.universityId) ? "true" : undefined}
                >
                  <label htmlFor="verify-university">University / institute *</label>
                  <UniSelect
                    id="verify-university"
                    name="universityId"
                    value={verifyUni}
                    onChange={setVerifyUni}
                    options={universityOptions}
                    placeholder={placeholders.university}
                    searchable
                    required
                    invalid={Boolean(verifyState.fieldErrors?.universityId)}
                  />
                  {verifyState.fieldErrors?.universityId && (
                    <small className="account-field__error">
                      {verifyState.fieldErrors.universityId}
                    </small>
                  )}
                </div>

                <label
                  className="account-field"
                  data-invalid={Boolean(verifyState.fieldErrors?.studentRegNo) ? "true" : undefined}
                >
                  <span>Student registration / index no *</span>
                  <input
                    type="text"
                    name="studentRegNo"
                    required
                    minLength={3}
                    maxLength={40}
                    autoCapitalize="characters"
                    autoCorrect="off"
                    placeholder={placeholders.studentRegNo}
                  />
                  {verifyState.fieldErrors?.studentRegNo ? (
                    <small className="account-field__error">
                      {verifyState.fieldErrors.studentRegNo}
                    </small>
                  ) : (
                    <small className="account-field__hint">
                      Stored only as a one-way cryptographic hash to prevent duplicate accounts.
                    </small>
                  )}
                </label>
              </div>

              {verifyUni === "__other__" && (
                <label
                  className="account-field"
                  data-invalid={Boolean(verifyState.fieldErrors?.customUniversityName) ? "true" : undefined}
                >
                  <span>Institute name *</span>
                  <input
                    type="text"
                    name="customUniversityName"
                    required
                    minLength={3}
                    maxLength={120}
                    value={verifyCustomUni}
                    onChange={(e) => setVerifyCustomUni(e.target.value)}
                    placeholder={placeholders.universityName}
                  />
                  {verifyState.fieldErrors?.customUniversityName && (
                    <small className="account-field__error">
                      {verifyState.fieldErrors.customUniversityName}
                    </small>
                  )}
                </label>
              )}

              <label
                className="account-field"
                data-invalid={photoError ? "true" : undefined}
              >
                <span>Student ID photo (JPEG, PNG, or WebP · max 5 MB) *</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  disabled={uploadStatus.uploading || verifyPending}
                  aria-invalid={Boolean(photoError) || undefined}
                />
                <small className="account-field__hint">
                  Privacy tip: you can cover your NIC number before taking the photo — only your name, photo, university, and student ID need to be visible.
                </small>
                {uploadStatus.uploading && (
                  <small className="account-field__hint">Uploading privately…</small>
                )}
                {photoError && (
                  <small className="account-field__error" role="alert">{photoError}</small>
                )}
                {uploadStatus.fileName && (
                  <small className="account-field__ok">
                    Uploaded privately: {uploadStatus.fileName}. Submit within one hour.
                  </small>
                )}
              </label>

              <div className="account-form__actions">
                <button
                  type="submit"
                  className="btn btn--primary"
                  disabled={verifyPending || uploadStatus.uploading || !proofObjectKey}
                >
                  {verifyPending ? "Submitting…" : "Submit for verification"}
                </button>
              </div>
            </form>
              </>
            )}
          </>
        )}
      </section>

      {/* Profile Editor */}
      <section
        className="account-card profile-glass-card lg-glass"
        aria-labelledby="profile-editor-h"
        data-glass=""
        data-lg-refraction="28"
        data-lg-bezel="26"
        data-lg-blur="6"
        data-lg-saturation="1.9"
      >
        <p className="eyebrow">Profile settings</p>
        <h2 id="profile-editor-h" className="account-section-title">
          Edit campus profile
        </h2>

        {(profileGuardError ?? profileState.error) && (
          <div className="account-alert account-alert--error" role="alert">
            {profileGuardError ?? profileState.error}
          </div>
        )}
        {profileState.message && !profileGuardError && (
          <div className="account-alert account-alert--ok" role="status">
            {profileState.message}
          </div>
        )}

        <form action={profileAction} onSubmit={handleProfileFormSubmit} noValidate className="account-form">
          <div className="account-grid-2">
            <label
              ref={profileHandleRef}
              className="account-field"
              data-invalid={Boolean(mergedProfileErrors.handle) ? "true" : undefined}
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
                  aria-invalid={Boolean(mergedProfileErrors.handle) || undefined}
                  value={handle}
                  onChange={(e) => {
                    setHandle(e.target.value.toLowerCase());
                    clearProfileFieldError("handle");
                    setProfileGuardError(null);
                  }}
                />
              </div>
              {mergedProfileErrors.handle && (
                <small className="account-field__error">
                  {mergedProfileErrors.handle}
                </small>
              )}
            </label>

            <label
              ref={profileNameRef}
              className="account-field"
              data-invalid={Boolean(mergedProfileErrors.displayName) ? "true" : undefined}
            >
              <span>Display name *</span>
              <input
                type="text"
                name="displayName"
                placeholder={placeholders.displayName}
                required
                minLength={2}
                maxLength={60}
                aria-invalid={Boolean(mergedProfileErrors.displayName) || undefined}
                value={displayName}
                onChange={(e) => {
                  setDisplayName(e.target.value);
                  clearProfileFieldError("displayName");
                  setProfileGuardError(null);
                }}
              />
              {mergedProfileErrors.displayName && (
                <small className="account-field__error">
                  {mergedProfileErrors.displayName}
                </small>
              )}
            </label>
          </div>

          <div
            ref={profileUniRef}
            className="account-field"
            data-invalid={Boolean(mergedProfileErrors.universityId) ? "true" : undefined}
          >
            <label htmlFor="profile-university">University / institute *</label>
            <UniSelect
              id="profile-university"
              name="universityId"
              value={selectedUni}
              onChange={(next) => {
                setSelectedUni(next);
                clearProfileFieldError("universityId");
                clearProfileFieldError("customUniversityName");
                setProfileGuardError(null);
              }}
              options={universityOptions}
              placeholder={placeholders.university}
              searchable
              required
              invalid={Boolean(mergedProfileErrors.universityId)}
            />
            {mergedProfileErrors.universityId && (
              <small className="account-field__error">
                {mergedProfileErrors.universityId}
              </small>
            )}
          </div>

          {selectedUni === "__other__" && (
            <label
              ref={profileCustomUniRef}
              className="account-field"
              data-invalid={Boolean(mergedProfileErrors.customUniversityName) ? "true" : undefined}
            >
              <span>Institute name *</span>
              <input
                type="text"
                name="customUniversityName"
                placeholder={placeholders.universityName}
                required
                minLength={3}
                maxLength={120}
                aria-invalid={Boolean(mergedProfileErrors.customUniversityName) || undefined}
                value={customUni}
                onChange={(e) => {
                  setCustomUni(e.target.value);
                  clearProfileFieldError("customUniversityName");
                  setProfileGuardError(null);
                }}
              />
              {mergedProfileErrors.customUniversityName && (
                <small className="account-field__error">
                  {mergedProfileErrors.customUniversityName}
                </small>
              )}
            </label>
          )}

          <div className="account-grid-3">
            <label
              className="account-field"
              data-invalid={Boolean(profileState.fieldErrors?.faculty) ? "true" : undefined}
            >
              <span>Faculty</span>
              <SuggestInput
                name="faculty"
                maxLength={80}
                defaultValue={profile.faculty ?? ""}
                placeholder={placeholders.faculty}
                suggestions={FACULTY_SUGGESTIONS}
              />
              {profileState.fieldErrors?.faculty && (
                <small className="account-field__error">
                  {profileState.fieldErrors.faculty}
                </small>
              )}
            </label>
            <label
              ref={profileDegreeRef}
              className="account-field"
              data-invalid={Boolean(mergedProfileErrors.degreeProgram) ? "true" : undefined}
            >
              <span>Degree program *</span>
              <SuggestInput
                name="degreeProgram"
                maxLength={100}
                value={degreeProgram}
                onValueChange={(next) => {
                  setDegreeProgram(next);
                  clearProfileFieldError("degreeProgram");
                  setProfileGuardError(null);
                }}
                required
                ariaInvalid={Boolean(mergedProfileErrors.degreeProgram)}
                placeholder={placeholders.degreeProgram}
                suggestions={DEGREE_SUGGESTIONS}
              />
              {mergedProfileErrors.degreeProgram && (
                <small className="account-field__error">
                  {mergedProfileErrors.degreeProgram}
                </small>
              )}
            </label>
            <label
              className="account-field"
              data-invalid={Boolean(profileState.fieldErrors?.intakeYear) ? "true" : undefined}
            >
              <span>Intake year</span>
              <input
                type="number"
                name="intakeYear"
                placeholder={placeholders.intakeYear}
                min={2015}
                max={2040}
                defaultValue={profile.intakeYear ?? ""}
              />
              {profileState.fieldErrors?.intakeYear && (
                <small className="account-field__error">
                  {profileState.fieldErrors.intakeYear}
                </small>
              )}
            </label>
          </div>

          <label
            className="account-field"
            data-invalid={Boolean(profileState.fieldErrors?.bio) ? "true" : undefined}
          >
            <span>Bio</span>
            <textarea
              name="bio"
              placeholder={placeholders.bio}
              rows={3}
              maxLength={280}
              defaultValue={profile.bio ?? ""}
            />
            {profileState.fieldErrors?.bio && (
              <small className="account-field__error">
                {profileState.fieldErrors.bio}
              </small>
            )}
          </label>

          <label className="account-field">
            <span>Skills (comma-separated)</span>
            <input
              type="text"
              name="skills"
              placeholder={placeholders.skills}
              defaultValue={profile.skills.join(", ")}
            />
          </label>

          <label className="account-checkbox">
            <input
              type="checkbox"
              name="canOfferServices"
              defaultChecked={profile.canOfferServices}
            />
            <span>Available to offer peer IT support or tutoring when pilot launches</span>
          </label>

          <div className="account-grid-2">
            <label
              className="account-field"
              data-invalid={Boolean(profileState.fieldErrors?.whatsappRaw) ? "true" : undefined}
            >
              <span>Private WhatsApp number (optional)</span>
              <input
                type="tel"
                name="whatsappNumber"
                defaultValue={profile.whatsappNumber ?? ""}
                placeholder={placeholders.whatsappNumber}
              />
              {profileState.fieldErrors?.whatsappRaw ? (
                <small className="account-field__error">
                  {profileState.fieldErrors.whatsappRaw}
                </small>
              ) : (
                <small className="account-field__hint">
                  Never shown publicly. Used only if you accept an inquiry.
                </small>
              )}
            </label>

            <div className="account-field">
              <label htmlFor="profile-contact-pref">Inquiry contact preference</label>
              <UniSelect
                id="profile-contact-pref"
                name="contactPreference"
                value={contactPreference}
                onChange={setContactPreference}
                options={contactOptions}
              />
            </div>
          </div>

          <div className="account-form__actions">
            <button type="submit" className="btn btn--primary" disabled={profilePending}>
              {profilePending ? "Saving…" : "Save changes"}
            </button>
          </div>
        </form>
      </section>

      {/* Danger zone */}
      {profile.role !== "admin" && (
        <section
          className="account-card account-card--danger profile-glass-card lg-glass"
          aria-labelledby="danger-h"
          data-glass=""
          data-lg-refraction="28"
          data-lg-bezel="26"
          data-lg-blur="6"
          data-lg-saturation="1.9"
        >
        <p className="eyebrow eyebrow--danger">Danger zone</p>
        <h2 id="danger-h" className="account-section-title">
          Close account
        </h2>
        <p className="account-lead">
          Closing your account signs you out on all devices, disables access, removes
          your public profile and queues your ID photos for deletion. You cannot reopen
          it in settings. This does not erase your sign-in details, verification history,
          messages or moderation records. <Link href="/privacy">Privacy details</Link>
        </p>

        {!confirmDelete ? (
          <button
            type="button"
            className="btn btn--secondary account-btn-danger"
            onClick={() => setConfirmDelete(true)}
          >
            Close my account
          </button>
        ) : (
          <form action={deleteAccountAction} className="account-form__actions">
            <button type="submit" className="btn account-btn-danger-solid">
              Yes, close my account
            </button>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => setConfirmDelete(false)}
            >
              Cancel
            </button>
          </form>
        )}
        </section>
      )}

      {isClient &&
        showOtpCodeStep &&
        createPortal(
          <div className="verify-otp-modal__root">
            <div
              className="verify-otp-modal__backdrop"
              onClick={closeOtpModal}
              aria-hidden="true"
            />
            <div
              className="verify-otp-modal__stage"
              onClick={(event) => {
                if (event.target === event.currentTarget) closeOtpModal();
              }}
            >
              <div
                className="verify-otp-card verify-otp-card--modal lg-glass"
                data-glass=""
                data-lg-refraction="22"
                data-lg-bezel="22"
                data-lg-blur="3"
                data-success={otpSuccessAnim ? "true" : undefined}
                role="dialog"
                aria-modal="true"
                aria-labelledby="verify-otp-title"
              >
                {!otpSuccessAnim && (
                  <button
                    type="button"
                    className="verify-otp-card__close"
                    aria-label="Close code popup"
                    title="Close"
                    onClick={closeOtpModal}
                    disabled={otpVerifyPending || otpRequestPending}
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                )}

                <div
                  ref={otpIconRef}
                  className="verify-otp-card__icon"
                  data-success={otpSuccessAnim ? "true" : undefined}
                  aria-hidden="true"
                >
                  {otpSuccessAnim ? (
                    <Check size={26} strokeWidth={2.5} />
                  ) : (
                    <Mail size={24} strokeWidth={2} />
                  )}
                </div>

                <h3 id="verify-otp-title" className="verify-otp-card__title">
                  {otpSuccessAnim ? "Email verified!" : "Check your email"}
                </h3>
                {otpSuccessAnim ? (
                  <p className="verify-otp-card__sub">
                    Your student badge, Campus Chat, and UniMe AI are now unlocked.
                  </p>
                ) : (
                  <>
                    <p className="verify-otp-card__sub">
                      Enter the verification code sent to
                      <br />
                      <strong className="verify-otp-card__email">
                        {activeMaskedEmail ?? "your student mailbox"}
                      </strong>
                    </p>
                    <p className="verify-otp-card__meta">
                      {activeOtpUniName ?? "University mailbox"} · Expires in 10 min
                    </p>
                  </>
                )}

                <hr className="verify-otp-card__divider" />

                {!otpSuccessAnim && (otpVerifyState.error || otpRequestState.error) && (
                  <div
                    className="account-alert account-alert--error"
                    role="alert"
                    style={{ width: "100%", textAlign: "left" }}
                  >
                    {otpVerifyState.error ?? otpRequestState.error}
                  </div>
                )}

                {otpUni && otpRegNo && otpEmail && (
                  <form id="otp-resend-form" action={otpRequestAction} hidden>
                    <input type="hidden" name="universityId" value={otpUni} />
                    <input type="hidden" name="studentRegNo" value={otpRegNo} />
                    <input type="hidden" name="uniEmail" value={otpEmail} />
                  </form>
                )}

                <form
                  action={otpVerifyAction}
                  onSubmit={handleOtpVerifySubmit}
                  noValidate
                  className="verify-otp-card__form"
                >
                  <input type="hidden" name="otp" value={otpCodeValue} />

                  <div
                    className="verify-otp-group"
                    data-success={otpSuccessAnim ? "true" : undefined}
                    data-invalid={
                      !otpSuccessAnim &&
                      Boolean(otpClientError || otpVerifyState.fieldErrors?.otp)
                        ? "true"
                        : undefined
                    }
                  >
                    <div
                      ref={otpSlotsWrapRef}
                      className="verify-otp-slots"
                      role="group"
                      aria-label="6-digit verification code"
                    >
                      {otpDigits.map((digit, index) => (
                        <input
                          key={index}
                          ref={(el) => {
                            otpSlotRefs.current[index] = el;
                          }}
                          type="text"
                          inputMode="numeric"
                          autoComplete={index === 0 ? "one-time-code" : "off"}
                          maxLength={6}
                          placeholder={placeholders.otpDigit}
                          value={digit}
                          onChange={(e) => handleOtpDigitChange(index, e.target.value)}
                          onKeyDown={(e) => handleOtpSlotKeyDown(index, e)}
                          onPaste={handleOtpPaste}
                          onFocus={(e) => e.currentTarget.select()}
                          aria-label={`Digit ${index + 1} of 6`}
                          aria-invalid={
                            (!otpSuccessAnim &&
                              Boolean(otpClientError || otpVerifyState.fieldErrors?.otp)) ||
                            undefined
                          }
                          className="verify-otp-slot"
                          data-filled={digit ? "true" : undefined}
                          disabled={otpVerifyPending || otpSuccessAnim}
                        />
                      ))}
                    </div>

                    {!otpSuccessAnim && (otpClientError || otpVerifyState.fieldErrors?.otp) && (
                      <small className="account-field__error" style={{ textAlign: "center" }}>
                        {otpClientError ?? otpVerifyState.fieldErrors?.otp}
                      </small>
                    )}
                  </div>

                  {!otpSuccessAnim && (
                    <p className="verify-otp-resend">
                      Didn&apos;t get your code?{" "}
                      {cooldownLeftSec > 0 ? (
                        <span className="verify-otp-resend__wait">
                          Send a new code ({cooldownLeftSec}s)
                        </span>
                      ) : otpUni && otpRegNo && otpEmail ? (
                        <button
                          type="submit"
                          form="otp-resend-form"
                          className="verify-otp-resend__btn"
                          disabled={otpRequestPending || otpVerifyPending}
                        >
                          {otpRequestPending ? "Sending…" : "Send a new code"}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="verify-otp-resend__btn"
                          onClick={closeOtpModal}
                          disabled={otpVerifyPending}
                        >
                          Send a new code
                        </button>
                      )}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="btn btn--primary verify-otp-submit"
                    data-success={otpSuccessAnim ? "true" : undefined}
                    disabled={otpVerifyPending || otpSuccessAnim}
                  >
                    {otpSuccessAnim
                      ? "Verified ✓"
                      : otpVerifyPending
                        ? "Verifying…"
                        : "Verify email"}
                  </button>
                </form>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
