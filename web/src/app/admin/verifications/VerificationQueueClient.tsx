"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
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

type VerificationQueueClientProps = {
  pendingItems: PendingVerificationItem[];
  pendingTotal: number;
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
    <article className="admin-panel admin-review-card">
      <div className="admin-review-card__top">
        <div className="admin-review-identity">
          <StudentAvatar
            avatarUrl={item.avatarUrl}
            avatarSeed={item.avatarSeed}
            displayName={item.displayName}
            size={54}
          />
          <div>
            <div className="admin-review-title-row">
              <h3>{item.displayName}</h3>
              {item.universityShortName && (
                <span className="admin-badge">{item.universityShortName}</span>
              )}
            </div>
            <p className="admin-review-muted">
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
        <span className="admin-review-time">
          Submitted {formatDateTime(item.submittedAt)}
        </span>
      </div>

      <dl className="admin-review-meta">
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
              className="admin-badge"
              data-value={
                item.aiPrecheck.recommendation === "likely_valid"
                  ? "verified"
                  : item.aiPrecheck.recommendation === "needs_careful_review"
                    ? "pending"
                    : "rejected"
              }
            >
              {item.aiPrecheck.recommendation.replace(/_/g, " ")}
            </span>
          </div>
          <div className="admin-ai-chips">
            <span className="admin-badge">
              ID card: {item.aiPrecheck.isStudentIdCard ? "Yes" : "No"}
            </span>
            <span className="admin-badge">
              Clarity: {item.aiPrecheck.readability.replace(/_/g, " ")}
            </span>
            <span className="admin-badge">Name: {item.aiPrecheck.nameMatches}</span>
            <span className="admin-badge">
              Campus: {item.aiPrecheck.universityMatches}
            </span>
            <span className="admin-badge">Reg no: {item.aiPrecheck.regNoMatches}</span>
          </div>
          {item.aiPrecheck.flags.length > 0 && (
            <ul className="admin-ai-flags">
              {item.aiPrecheck.flags.map((flag) => (
                <li key={flag}>{flag}</li>
              ))}
            </ul>
          )}
          <small className="admin-review-muted">
            Assistant hint only — admin makes the final decision.
          </small>
        </div>
      ) : (
        <div className="admin-ai-box admin-ai-box--empty">
          <small className="admin-review-muted">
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
        <div className="admin-alert admin-alert--warn">
          No proof image attached to this record.
        </div>
      )}

      {error && (
        <div className="admin-alert admin-alert--error" role="alert">
          {error}
        </div>
      )}

      <div className="admin-actions">
        <button
          type="button"
          className="admin-button admin-button--primary"
          disabled={isPending}
          onClick={() => submitDecision("approve")}
        >
          {isPending ? "Saving…" : "Approve & delete ID photo"}
        </button>

        <button
          type="button"
          className="admin-button admin-button--danger"
          disabled={isPending}
          onClick={() => setRejectOpen((prev) => !prev)}
        >
          {rejectOpen ? "Hide reject options" : "Reject…"}
        </button>
      </div>

      {rejectOpen && (
        <div className="admin-reject-box">
          <div className="admin-actions">
            {REJECT_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                className="admin-button"
                aria-pressed={reason === preset}
                onClick={() => setReason(preset)}
              >
                {preset}
              </button>
            ))}
          </div>

          <label>
            Rejection reason (shown to student)
            <input
              type="text"
              maxLength={240}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain what the student should fix and resubmit"
            />
          </label>

          <div className="admin-actions">
            <button
              type="button"
              className="admin-button admin-button--danger"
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
  pendingTotal,
}: VerificationQueueClientProps) {
  const router = useRouter();
  const [completed, setCompleted] = useState<string[]>([]);
  const items = pendingItems.filter((item) => !completed.includes(item.id));
  const [notice, setNotice] = useState<string | null>(null);
  const [zoomed, setZoomed] = useState<{ src: string; alt: string } | null>(null);
  const lightbox = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (zoomed && lightbox.current && !lightbox.current.open) lightbox.current.showModal();
  }, [zoomed]);

  const handleCompleted = (id: string, message: string) => {
    setCompleted((previous) => [...previous, id]);
    router.refresh();
    setNotice(message);
  };

  return (
    <div className="admin-queue-stack">
      <section className="admin-panel">
        <div className="admin-queue-header">
          <h2>Student ID verification queue</h2>
          <span className="admin-badge" data-value="pending">
            {pendingTotal} pending
          </span>
        </div>
        <p>
          Compare each student’s profile name and university with their uploaded ID photo. Approving or rejecting permanently deletes the private ID image from Vercel Blob.
        </p>

        {notice && (
          <div className="admin-alert admin-alert--ok" role="status">
            {notice}
          </div>
        )}
      </section>

      {items.length === 0 ? (
        <section className="admin-panel">
          <p>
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


      {zoomed && (
        <dialog
          ref={lightbox}
          className="admin-lightbox"
          aria-label="Full-size student ID proof"
          onClose={() => setZoomed(null)}
          onClick={(event) => { if (event.target === event.currentTarget) lightbox.current?.close(); }}
        >
          <button
            type="button"
            className="admin-lightbox__close"
            onClick={() => lightbox.current?.close()}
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
        </dialog>
      )}
    </div>
  );
}
