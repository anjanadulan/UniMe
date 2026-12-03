"use client";

export function Suggestions({
  children,
  compact = false,
}: {
  children: React.ReactNode;
  compact?: boolean;
}) {
  return (
    <div
      className={`aie-suggestions${compact ? " aie-suggestions--row" : ""}`}
      role="list"
    >
      {children}
    </div>
  );
}

export function Suggestion({
  suggestion,
  onClick,
  disabled = false,
  compact = false,
}: {
  suggestion: string;
  onClick: (suggestion: string) => void;
  disabled?: boolean;
  compact?: boolean;
}) {
  return (
    <button
      type="button"
      role="listitem"
      className={`aie-suggestion${compact ? " aie-suggestion--pill" : ""}`}
      disabled={disabled}
      onClick={() => onClick(suggestion)}
    >
      {suggestion}
    </button>
  );
}
