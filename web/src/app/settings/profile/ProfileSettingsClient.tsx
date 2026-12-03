"use client";

import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import StudentAvatar from "@/components/StudentAvatar";
import UniSelect, { type SelectOption } from "@/components/UniSelect";
import SuggestInput from "@/components/SuggestInput";
import { DEGREE_SUGGESTIONS, FACULTY_SUGGESTIONS } from "@/lib/data/academics";
import type { StudentVerification, University, UserProfile } from "@/db/schema";
import {
  deleteAccountAction,
  submitStudentIdVerificationAction,
  updateProfileAction,
  type ActionState,
} from "./actions";

type ProfileSettingsClientProps = {
  email: string;
  profile: UserProfile;
  latestVerification: StudentVerification | null;
  universities: University[];
  welcome?: boolean;
};

const INITIAL_STATE: ActionState = { ok: false };
const MAX_ID_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);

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

  const [selectedUni, setSelectedUni] = useState(
    profile.universityId ?? (profile.customUniversityName ? "__other__" : "")
  );
  const [customUni, setCustomUni] = useState(profile.customUniversityName ?? "");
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
  const [proofObjectKey, setProofObjectKey] = useState("");
  const [uploadStatus, setUploadStatus] = useState<{
    uploading: boolean;
    error?: string;
    fileName?: string;
  }>({ uploading: false });

  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_MIME.has(file.type)) {
      setUploadStatus({
        uploading: false,
        error: "Use a JPEG, PNG, or WebP image.",
      });
      return;
    }
    if (file.size > MAX_ID_BYTES) {
      setUploadStatus({
        uploading: false,
        error: "Image must be 5 MB or smaller.",
      });
      return;
    }

    setUploadStatus({ uploading: true });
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

      if (!response.ok || !result.ok || !result.objectPath) {
        setUploadStatus({
          uploading: false,
          error: result.error ?? "Upload failed.",
        });
        return;
      }

      setProofObjectKey(result.objectPath);
      setUploadStatus({ uploading: false, fileName: file.name });
    } catch (err) {
      setUploadStatus({
        uploading: false,
        error: err instanceof Error ? err.message : "Upload failed.",
      });
    }
  };

  const badgeLabel =
    profile.verificationStatus === "verified"
      ? "Verified student"
      : profile.verificationStatus === "pending"
        ? "Verification pending"
        : "Unverified";

  return (
    <div className="account-stack">
      {welcome && (
        <div className="account-alert account-alert--ok" role="status">
          Welcome to UniMe! Your student profile is live
          {profile.handle ? ` at /u/${profile.handle}` : ""}.
        </div>
      )}

      {/* Summary header */}
      <section className="account-card account-summary">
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
      <section className="account-card" aria-labelledby="verification-h">
        <p className="eyebrow">Campus trust</p>
        <h2 id="verification-h" className="account-section-title">
          Student verification
        </h2>

        {profile.verificationStatus === "verified" ? (
          <div className="account-alert account-alert--ok">
            Your student status is verified. You’re ready to post listings, offer IT services, and send private inquiries as soon as pilot modules launch.
          </div>
        ) : profile.verificationStatus === "pending" ? (
          <div className="account-alert account-alert--warn">
            Your student ID photo is in the moderator queue. Once reviewed, your uploaded photo is permanently deleted and your Verified Student badge will activate.
          </div>
        ) : (
          <>
            <p className="account-lead">
              Sign in with a university Google account for instant verification, or upload a photo of your student ID card below. ID photos are stored privately and deleted immediately after moderator review.
            </p>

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
                    placeholder="Select university"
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
                    placeholder="e.g. 220123X or IT22123456"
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
                    placeholder="Your institute name"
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
                data-invalid={Boolean(uploadStatus.error || verifyState.fieldErrors?.proofObjectKey) ? "true" : undefined}
              >
                <span>Student ID photo (JPEG, PNG, or WebP · max 5 MB) *</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  disabled={uploadStatus.uploading}
                />
                <small className="account-field__hint">
                  Privacy tip: you can cover your NIC number before taking the photo — only your name, photo, university, and student ID need to be visible.
                </small>
                {uploadStatus.uploading && (
                  <small className="account-field__hint">Uploading privately…</small>
                )}
                {uploadStatus.error && (
                  <small className="account-field__error">{uploadStatus.error}</small>
                )}
                {uploadStatus.fileName && (
                  <small className="account-field__ok">
                    Uploaded securely: {uploadStatus.fileName}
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
      </section>

      {/* Profile Editor */}
      <section className="account-card" aria-labelledby="profile-editor-h">
        <p className="eyebrow">Profile settings</p>
        <h2 id="profile-editor-h" className="account-section-title">
          Edit campus profile
        </h2>

        {profileState.error && (
          <div className="account-alert account-alert--error" role="alert">
            {profileState.error}
          </div>
        )}
        {profileState.message && (
          <div className="account-alert account-alert--ok" role="status">
            {profileState.message}
          </div>
        )}

        <form action={profileAction} className="account-form">
          <div className="account-grid-2">
            <label
              className="account-field"
              data-invalid={Boolean(profileState.fieldErrors?.handle) ? "true" : undefined}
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
                  placeholder="your_username"
                  defaultValue={profile.handle ?? ""}
                />
              </div>
              {profileState.fieldErrors?.handle && (
                <small className="account-field__error">
                  {profileState.fieldErrors.handle}
                </small>
              )}
            </label>

            <label
              className="account-field"
              data-invalid={Boolean(profileState.fieldErrors?.displayName) ? "true" : undefined}
            >
              <span>Display name *</span>
              <input
                type="text"
                name="displayName"
                required
                minLength={2}
                maxLength={60}
                defaultValue={profile.displayName}
              />
              {profileState.fieldErrors?.displayName && (
                <small className="account-field__error">
                  {profileState.fieldErrors.displayName}
                </small>
              )}
            </label>
          </div>

          <div
            className="account-field"
            data-invalid={Boolean(profileState.fieldErrors?.universityId) ? "true" : undefined}
          >
            <label htmlFor="profile-university">University / institute *</label>
            <UniSelect
              id="profile-university"
              name="universityId"
              value={selectedUni}
              onChange={setSelectedUni}
              options={universityOptions}
              placeholder="Select university"
              searchable
              required
              invalid={Boolean(profileState.fieldErrors?.universityId)}
            />
            {profileState.fieldErrors?.universityId && (
              <small className="account-field__error">
                {profileState.fieldErrors.universityId}
              </small>
            )}
          </div>

          {selectedUni === "__other__" && (
            <label
              className="account-field"
              data-invalid={Boolean(profileState.fieldErrors?.customUniversityName) ? "true" : undefined}
            >
              <span>Institute name *</span>
              <input
                type="text"
                name="customUniversityName"
                required
                minLength={3}
                maxLength={120}
                value={customUni}
                onChange={(e) => setCustomUni(e.target.value)}
              />
              {profileState.fieldErrors?.customUniversityName && (
                <small className="account-field__error">
                  {profileState.fieldErrors.customUniversityName}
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
                placeholder="e.g. Computing"
                suggestions={FACULTY_SUGGESTIONS}
              />
              {profileState.fieldErrors?.faculty && (
                <small className="account-field__error">
                  {profileState.fieldErrors.faculty}
                </small>
              )}
            </label>
            <label
              className="account-field"
              data-invalid={Boolean(profileState.fieldErrors?.degreeProgram) ? "true" : undefined}
            >
              <span>Degree program</span>
              <SuggestInput
                name="degreeProgram"
                maxLength={100}
                defaultValue={profile.degreeProgram ?? ""}
                placeholder="e.g. BSc (Hons) in IT"
                suggestions={DEGREE_SUGGESTIONS}
              />
              {profileState.fieldErrors?.degreeProgram && (
                <small className="account-field__error">
                  {profileState.fieldErrors.degreeProgram}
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
                placeholder="+94771234567"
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
      {profile.role !== "admin" && <section className="account-card account-card--danger" aria-labelledby="danger-h">
        <p className="eyebrow eyebrow--danger">Danger zone</p>
        <h2 id="danger-h" className="account-section-title">
          Delete account
        </h2>
        <p className="account-lead">
          Deleting your account removes your public profile, scrubs your personal info, and deletes any pending ID uploads. This cannot be undone.
        </p>

        {!confirmDelete ? (
          <button
            type="button"
            className="btn btn--secondary account-btn-danger"
            onClick={() => setConfirmDelete(true)}
          >
            Delete my account
          </button>
        ) : (
          <form action={deleteAccountAction} className="account-form__actions">
            <button type="submit" className="btn account-btn-danger-solid">
              Yes, permanently delete account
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
      </section>}
    </div>
  );
}
