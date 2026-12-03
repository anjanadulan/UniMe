"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import StudentAvatar from "@/components/StudentAvatar";
import type { AiIdPrecheck } from "@/lib/verification/ai-precheck";
import { reviewVerificationAction } from "./actions";

export type PendingVerificationItem = {
  id: string;
  userId: string;
  displayName: string;
  handle: string | null;
  email: string;
  avatarUrl: string | null;
  avatarSeed: string;
  universityName: string;
  universityShortName: string | null;
  faculty: string | null;
  intakeYear: number | null;
  hasProof: boolean;
  aiPrecheck: AiIdPrecheck | null;
  submittedAt: string;
};

export type ReviewedVerificationItem = {
  id: string;
  displayName: string;
  handle: string | null;
  universityName: string;
  method: string;
  status: string;
  rejectionReason: string | null;
  reviewedAt: string | null;
};

type VerificationQueueClientProps = {
  pendingItems: PendingVerificationItem[];
  recentItems: ReviewedVerificationItem[];
};

const REJECT_PRESETS = [
  "Photo is blurry or unreadable",
  "Name on ID does not match profile",
  "University does not match student ID",
  "Not a valid university student ID card",
  "Student ID appears expired",
];

function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("en-LK", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function ReviewCard({
  item,
  onZoom,
  onCompleted,
}: {
  item: PendingVerificationItem;
  onZoom: (src: string, alt: string) => void;
  onCompleted: (id: string, message: string) => void;
}) {
  const [rejectOpen, setRejectOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const proofSrc = `/api/admin/verifications/${item.id}/proof`;

  const submitDecision = (decision: "approve" | "reject") => {
    setError(null);
    if (decision === "reject" && reason.trim().length < 3) {
      setError("Pick a preset reason or type why it was rejected.");
      return;
    }

    const fd = new FormData();
    fd.set("verificationId", item.id);
    fd.set("decision", decision);
    fd.set("reason", decision === "approve" ? "Student ID verified in queue" : reason.trim());

    startTransition(async () => {
      const res = await reviewVerificationAction(fd);
      if (!res.ok) {
        setError(res.error ?? "Review action failed.");
        return;
      }
      onCompleted(item.id, res.message ?? "Updated.");
    });
  };

  return (
    <article className="account-card admin-review-card">
      <div className="admin-review-card__top">
        <div className="account-summary__identity">
          <StudentAvatar
            avatarUrl={item.avatarUrl}
            avatarSeed={item.avatarSeed}
            displayName={item.displayName}
            size={54}
          />
          <div>
            <div className="account-summary__title-row">
              <h3 className="admin-review-card__name">{item.displayName}</h3>
              {item.universityShortName && (
                <span className="uniselect__badge">{item.universityShortName}</span>
              )}
            </div>
            <p className="account-muted">
              {item.handle ? (
                <Link href={`/u/${item.handle}`} target="_blank">
                  @{item.handle}
                </Link>
              ) : (
                "(no handle yet)"
              )}{" "}
              · {item.email}
            </p>
          </div>
        </div>
        <span className="admin-review-card__time">
          Submitted {formatDateTime(item.submittedAt)}
        </span>
      </div>

      <dl className="public-card__meta">
        <div>
          <dt>University / Institute</dt>
          <dd>{item.universityName}</dd>
        </div>
        {item.faculty && (
          <div>
            <dt>Faculty</dt>
            <dd>{item.faculty}</dd>
          </div>
        )}
        {item.intakeYear && (
          <div>
            <dt>Intake</dt>
            <dd>{item.intakeYear}</dd>
          </div>
        )}
      </dl>

      {item.aiPrecheck ? (
        <div
          className={`admin-ai-box admin-ai-box--${item.aiPrecheck.recommendation}`}
        >
          <div className="admin-ai-box__head">
            <span className="admin-ai-box__title">AI Pre-check ({item.aiPrecheck.model})</span>
            <span
              className={`verify-pill verify-pill--${
                item.aiPrecheck.recommendation === "likely_valid"
                  ? "verified"
                  : item.aiPrecheck.recommendation === "needs_careful_review"
                    ? "pending"
                    : "unverified"
              }`}
            >
              {item.aiPrecheck.recommendation.replace(/_/g, " ")}
            </span>
          </div>
          <div className="admin-ai-chips">
            <span className="admin-ai-chip">
              ID card: {item.aiPrecheck.isStudentIdCard ? "Yes" : "No"}
            </span>
            <span className="admin-ai-chip">
              Clarity: {item.aiPrecheck.readability.replace(/_/g, " ")}
            </span>
            <span className="admin-ai-chip">Name: {item.aiPrecheck.nameMatches}</span>
            <span className="admin-ai-chip">
              Campus: {item.aiPrecheck.universityMatches}
            </span>
            <span className="admin-ai-chip">Reg no: {item.aiPrecheck.regNoMatches}</span>
          </div>
          {item.aiPrecheck.flags.length > 0 && (
            <ul className="admin-ai-flags">
              {item.aiPrecheck.flags.map((flag) => (
                <li key={flag}>{flag}</li>
              ))}
            </ul>
          )}
          <small className="account-field__hint">
            Assistant hint only — moderator makes the final decision.
          </small>
        </div>
      ) : (
        <div className="admin-ai-box admin-ai-box--empty">
          <small className="account-field__hint">
            AI pre-check not run for this submission (add <code>GEMINI_API_KEY</code> in env to enable automatic pre-checking).
          </small>
        </div>
      )}

      {item.hasProof ? (
        <div className="admin-proof-wrap">
          <button
            type="button"
            className="admin-proof-btn"
            onClick={() =>
              onZoom(proofSrc, `${item.displayName} student ID proof`)
            }
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={proofSrc}
              alt={`${item.displayName} student ID proof`}
              className="admin-proof-img"
            />
            <span className="admin-proof-hint">Click photo to inspect full size</span>
          </button>
        </div>
      ) : (
        <div className="account-alert account-alert--warn">
          No proof image attached to this record.
        </div>
      )}

      {error && (
        <div className="account-alert account-alert--error" role="alert">
          {error}
        </div>
      )}

      <div className="account-form__actions">
        <button
          type="button"
          className="btn btn--primary"
          disabled={isPending}
          onClick={() => submitDecision("approve")}
        >
          {isPending ? "Saving…" : "Approve & delete ID photo"}
        </button>

        <button
          type="button"
          className="btn btn--secondary account-btn-danger"
          disabled={isPending}
          onClick={() => setRejectOpen((prev) => !prev)}
        >
          {rejectOpen ? "Hide reject options" : "Reject…"}
        </button>
      </div>

      {rejectOpen && (
        <div className="admin-reject-box">
          <div className="admin-preset-row">
            {REJECT_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                className="admin-preset-chip"
                data-active={reason === preset ? "true" : "false"}
                onClick={() => setReason(preset)}
              >
                {preset}
              </button>
            ))}
          </div>

          <label className="account-field">
            <span>Rejection reason (shown to student)</span>
            <input
              type="text"
              maxLength={240}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain what the student should fix and resubmit"
            />
          </label>

          <div className="account-form__actions">
            <button
              type="button"
              className="btn account-btn-danger-solid"
              disabled={isPending || reason.trim().length < 3}
              onClick={() => submitDecision("reject")}
            >
              {isPending ? "Rejecting…" : "Confirm reject & delete photo"}
            </button>
          </div>
        </div>
      )}
    </article>
  );
}

export default function VerificationQueueClient({
  pendingItems,
  recentItems,
}: VerificationQueueClientProps) {
  const [items, setItems] = useState(pendingItems);
  const [notice, setNotice] = useState<string | null>(null);
  const [zoomed, setZoomed] = useState<{ src: string; alt: string } | null>(null);

  const handleCompleted = (id: string, message: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
    setNotice(message);
  };

  return (
    <div className="account-stack">
      <section className="account-card">
        <p className="eyebrow">Moderation · Student trust</p>
        <div className="account-summary__title-row">
          <h1 className="account-title account-title--sm">
            Student ID verification queue
          </h1>
          <span className="verify-pill verify-pill--pending">
            {items.length} pending
          </span>
        </div>
        <p className="account-lead">
          Compare each student’s profile name and university with their uploaded ID photo. Approving or rejecting permanently deletes the private ID image from Vercel Blob.
        </p>

        {notice && (
          <div className="account-alert account-alert--ok" role="status">
            {notice}
          </div>
        )}
      </section>

      {items.length === 0 ? (
        <section className="account-card">
          <p className="account-lead">
            All caught up — no pending student ID verifications right now.
          </p>
        </section>
      ) : (
        items.map((item) => (
          <ReviewCard
            key={item.id}
            item={item}
            onZoom={(src, alt) => setZoomed({ src, alt })}
            onCompleted={handleCompleted}
          />
        ))
      )}

      {recentItems.length > 0 && (
        <section className="account-card">
          <p className="eyebrow">Audit history</p>
          <h2 className="account-section-title">Recent decisions</h2>
          <div className="admin-history-list">
            {recentItems.map((entry) => (
              <div key={entry.id} className="admin-history-row">
                <div>
                  <strong>{entry.displayName}</strong>{" "}
                  {entry.handle && (
                    <span className="account-muted">@{entry.handle}</span>
                  )}
                  <p className="account-muted">
                    {entry.universityName} · {entry.method}
                    {entry.rejectionReason ? ` · ${entry.rejectionReason}` : ""}
                  </p>
                </div>
                <div className="admin-history-row__right">
                  <span
                    className={`verify-pill verify-pill--${
                      entry.status === "approved" ? "verified" : "unverified"
                    }`}
                  >
                    {entry.status}
                  </span>
                  <span className="account-field__hint">
                    {formatDateTime(entry.reviewedAt)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {zoomed && (
        <div
          className="admin-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label="Full-size student ID proof"
          onClick={() => setZoomed(null)}
        >
          <button
            type="button"
            className="admin-lightbox__close"
            onClick={() => setZoomed(null)}
            aria-label="Close preview"
          >
            Close ×
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={zoomed.src}
            alt={zoomed.alt}
            className="admin-lightbox__img"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
