"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ThinkingStep,
  ThinkingStepDetails,
  ThinkingSteps,
  ThinkingStepsContent,
  ThinkingStepsHeader,
} from "@/components/ui/thinking-steps";
import type { IconName } from "@/lib/icon-context";

type AiThinkingStepsProps = {
  reasoningText: string;
  isStreaming: boolean;
  isWaitingFirstToken?: boolean;
  hasFinalAnswer?: boolean;
};

type ParsedStep = {
  label: string;
  icon: IconName;
  details: string[];
};

function pickStepIcon(label: string): IconName {
  const lower = label.toLowerCase();
  if (/check|verify|scope|guard|policy|valid/.test(lower)) return "shield";
  if (/search|analy|inspect|read|identif|understand|parse/.test(lower))
    return "search";
  if (/code|implement|script|query|sketch|syntax|example|snippet/.test(lower))
    return "file";
  if (/plan|design|approach|structur|outline|compare|idea/.test(lower))
    return "lightbulb";
  if (/write|draft|format|summar|final|answer|respond/.test(lower))
    return "pencil";
  return "brain";
}

function truncateLabel(raw: string, max = 72): string {
  const clean = raw
    .replace(/^\*\*|\*\*$/g, "")
    .replace(/^#+\s*/, "")
    .replace(/\s+/g, " ")
    .trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1)}…`;
}

/**
 * Parses Gemini's streamed thinking text into sequential ThinkingStep items.
 * Gemini 2.5 Flash typically outputs sections starting with **Heading** followed by notes.
 */
function parseReasoningIntoSteps(raw: string): ParsedStep[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];

  const blocks = trimmed
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  const steps: ParsedStep[] = [];

  for (const block of blocks) {
    const lines = block
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) continue;

    const first = lines[0];
    const boldHeading = first.match(/^\*\*([^*]{3,90})\*\*(.*)$/);

    if (boldHeading) {
      const label = truncateLabel(boldHeading[1]);
      const restOfFirst = boldHeading[2].replace(/^[:\-\s]+/, "").trim();
      const detailLines = [
        ...(restOfFirst ? [restOfFirst] : []),
        ...lines.slice(1),
      ].slice(0, 6);

      steps.push({
        label,
        icon: pickStepIcon(label),
        details: detailLines,
      });
    } else if (steps.length > 0 && lines.length <= 4 && first.length < 180) {
      // Attach continuation notes to previous step instead of creating noisy tiny steps
      const prev = steps[steps.length - 1];
      if (prev.details.length < 6) {
        prev.details.push(...lines.slice(0, 6 - prev.details.length));
      }
    } else {
      const firstSentence = first.split(/(?<=[.!?])\s+/)[0] ?? first;
      const label = truncateLabel(firstSentence, 64);
      const remainder = first.slice(firstSentence.length).trim();
      const detailLines = [
        ...(remainder ? [remainder] : []),
        ...lines.slice(1),
      ].slice(0, 6);

      steps.push({
        label,
        icon: pickStepIcon(label),
        details: detailLines,
      });
    }
  }

  return steps.slice(0, 8);
}

export default function AiThinkingSteps({
  reasoningText,
  isStreaming,
  isWaitingFirstToken = false,
  hasFinalAnswer = false,
}: AiThinkingStepsProps) {
  const [durationSec, setDurationSec] = useState<number | null>(null);
  const startedAtRef = useRef<number | null>(
    isStreaming || isWaitingFirstToken ? Date.now() : null
  );

  const running = isStreaming || isWaitingFirstToken;

  useEffect(() => {
    if (running) {
      if (startedAtRef.current === null) {
        startedAtRef.current = Date.now();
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
  }, [running]);

  const parsedSteps = useMemo(
    () => parseReasoningIntoSteps(reasoningText),
    [reasoningText]
  );

  if (!running && parsedSteps.length === 0) return null;

  const headerText = running
    ? "Thinking"
    : parsedSteps.length > 0
      ? "Thought process"
      : "Thinking";

  return (
    <div className="mb-2.5 font-[family-name:var(--font-inter-ff),var(--font-text)]">
      <ThinkingSteps running={running} defaultOpen={running} size="compact">
        <ThinkingStepsHeader meta={durationSec ? `${durationSec}s` : undefined}>
          {headerText}
        </ThinkingStepsHeader>

        <ThinkingStepsContent>
          {parsedSteps.length === 0 ? (
            <ThinkingStep
              icon="brain"
              label="Analyzing your study question"
              status="active"
              isLast
            />
          ) : (
            <>
              {parsedSteps.map((step, idx) => {
                const isLastParsed = idx === parsedSteps.length - 1;
                const showDoneStep = !running && hasFinalAnswer;
                const stepStatus =
                  running && isLastParsed ? "active" : "complete";

                return (
                  <ThinkingStep
                    key={`${idx}-${step.label}`}
                    icon={step.icon}
                    label={step.label}
                    status={stepStatus}
                    isLast={isLastParsed && !showDoneStep}
                  >
                    {step.details.length > 0 && (
                      <ThinkingStepDetails
                        summary={`Notes (${step.details.length})`}
                        details={step.details}
                      />
                    )}
                  </ThinkingStep>
                );
              })}

              {!running && hasFinalAnswer && (
                <ThinkingStep
                  icon="check"
                  label="Ready"
                  status="complete"
                  isLast
                />
              )}
            </>
          )}
        </ThinkingStepsContent>
      </ThinkingSteps>
    </div>
  );
}
