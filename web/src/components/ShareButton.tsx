"use client";

import { useState } from "react";

const SHARE_TITLE = "UniMe — A platform for university life";
const SHARE_TEXT =
  "Help choose which campus IT services & student tech marketplace features UniMe launches first (~3 min):";

export default function ShareButton({ siteUrl }: { siteUrl: string }) {
  const [status, setStatus] = useState<"idle" | "copied">("idle");

  const handleShare = async () => {
    const shareUrl = typeof window !== "undefined" ? window.location.origin : siteUrl;

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title: SHARE_TITLE, text: SHARE_TEXT, url: shareUrl });
        return;
      } catch (err) {
        if ((err as Error)?.name === "AbortError") return;
      }
    }

    const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(`${SHARE_TEXT} ${shareUrl}`)}`;
    const opened = window.open(whatsappUrl, "_blank", "noopener,noreferrer");
    if (!opened && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(shareUrl);
        setStatus("copied");
        window.setTimeout(() => setStatus("idle"), 2400);
      } catch {
        /* clipboard unavailable */
      }
    }
  };

  return (
    <button type="button" className="btn btn--secondary share-btn" onClick={handleShare}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M18 8a3 3 0 1 0-2.83-4H15a3 3 0 0 0 .17 1L8.91 8.7a3 3 0 1 0 0 6.6l6.26 3.7a3 3 0 1 0 .9-1.6l-6.25-3.7a3 3 0 0 0 0-3.4l6.25-3.7A3 3 0 0 0 18 8Z"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span>{status === "copied" ? "Link copied" : "Share with campus friends"}</span>
    </button>
  );
}
