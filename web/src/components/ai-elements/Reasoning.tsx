"use client";

import { useEffect, useRef, useState } from "react";
import Shimmer from "./Shimmer";

type ReasoningProps = {
  text: string;
  isStreaming: boolean;
};

/**
 * Collapsible Reasoning block modeled on Vercel AI Elements <Reasoning>:
 * opens automatically while the model is thinking, measures duration,
 * and auto-collapses once the final answer begins streaming.
 */
export default function Reasoning({ text, isStreaming }: ReasoningProps) {
  const [open, setOpen] = useState(isStreaming);
  const [durationSec, setDurationSec] = useState<number | null>(null);
  const startedAtRef = useRef<number | null>(isStreaming ? Date.now() : null);
  const userToggledRef = useRef(false);

  useEffect(() => {
    if (isStreaming) {
      if (startedAtRef.current === null) {
        startedAtRef.current = Date.now();
      }
      if (!userToggledRef.current) {
        setOpen(true);
      }
      const timer = setInterval(() => {
        if (startedAtRef.current !== null) {
          setDurationSec(
            Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000))
          );
        }
      }, 1000);
      return () => clearInterval(timer);
    }

    if (startedAtRef.current !== null) {
      setDurationSec(
        Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000))
      );
      startedAtRef.current = null;
    }

    if (!userToggledRef.current) {
      const collapseTimer = setTimeout(() => setOpen(false), 600);
      return () => clearTimeout(collapseTimer);
    }
  }, [isStreaming]);

  if (!text.trim() && !isStreaming) return null;

  return (
    <div className="aie-reasoning" data-open={open ? "true" : "false"}>
      <button
        type="button"
        className="aie-reasoning__trigger"
        aria-expanded={open}
        onClick={() => {
          userToggledRef.current = true;
          setOpen((prev) => !prev);
        }}
      >
        <svg
          className="aie-reasoning__brain"
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M12 3a6 6 0 0 0-6 6c0 2.2 1.2 4.1 3 5.1V17a1 1 0 0 0 1 1h4a1 1 0 0 0 1-1v-2.9c1.8-1 3-2.9 3-5.1a6 6 0 0 0-6-6Zm-2 18h4"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>

        {isStreaming ? (
          <Shimmer>
            {durationSec ? `Thinking… ${durationSec}s` : "Thinking…"}
          </Shimmer>
        ) : (
          <span>
            {durationSec ? `Thought for ${durationSec}s` : "View reasoning"}
          </span>
        )}

        <svg
          className="aie-reasoning__chevron"
          width="14"
          height="14"
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M4.5 6.25 8 9.75l3.5-3.5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {open && (
        <div className="aie-reasoning__content">
          <p>{text || "Analyzing your question…"}</p>
        </div>
      )}
    </div>
  );
}
