"use client";

import { useId, useMemo, useRef, useState } from "react";
import type { SuggestionItem } from "@/lib/data/academics";

type SuggestInputProps = {
  name: string;
  defaultValue?: string;
  value?: string;
  onValueChange?: (next: string) => void;
  placeholder?: string;
  maxLength?: number;
  suggestions: SuggestionItem[];
  maxResults?: number;
  required?: boolean;
  ariaInvalid?: boolean;
};

export default function SuggestInput({
  name,
  defaultValue = "",
  value: controlledValue,
  onValueChange,
  placeholder,
  maxLength,
  suggestions,
  maxResults = 6,
  required = false,
  ariaInvalid = false,
}: SuggestInputProps) {
  const listId = useId();
  const [internalValue, setInternalValue] = useState(defaultValue);
  const value = controlledValue !== undefined ? controlledValue : internalValue;
  const setValue = (next: string) => {
    if (controlledValue === undefined) setInternalValue(next);
    onValueChange?.(next);
  };
  const [focused, setFocused] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);

  const matches = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q) return [];

    const scored: Array<{ item: SuggestionItem; rank: number }> = [];
    for (const item of suggestions) {
      const label = item.value.toLowerCase();
      if (label === q) continue; // already typed exact value
      const keywords = (item.keywords ?? "").toLowerCase();

      if (label.startsWith(q)) {
        scored.push({ item, rank: 0 });
      } else if (label.split(/[\s&()/-]+/).some((w) => w.startsWith(q))) {
        scored.push({ item, rank: 1 });
      } else if (label.includes(q)) {
        scored.push({ item, rank: 2 });
      } else if (keywords.split(/\s+/).some((w) => w.startsWith(q))) {
        scored.push({ item, rank: 3 });
      } else if (keywords.includes(q)) {
        scored.push({ item, rank: 4 });
      }
    }

    scored.sort((a, b) => a.rank - b.rank || a.item.value.localeCompare(b.item.value));
    return scored.slice(0, maxResults).map((entry) => entry.item);
  }, [value, suggestions, maxResults]);

  const showList = focused && !dismissed && matches.length > 0;

  const pick = (nextValue: string) => {
    setValue(nextValue);
    setDismissed(true);
    setActiveIndex(-1);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showList) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      event.stopPropagation();
      setActiveIndex((prev) => (prev + 1) % matches.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      event.stopPropagation();
      setActiveIndex((prev) => (prev <= 0 ? matches.length - 1 : prev - 1));
    } else if (event.key === "Enter" && activeIndex >= 0) {
      event.preventDefault();
      event.stopPropagation();
      const chosen = matches[activeIndex];
      if (chosen) pick(chosen.value);
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      setDismissed(true);
      setActiveIndex(-1);
    }
  };

  return (
    <div className="suggest-input">
      <input
        ref={inputRef}
        type="text"
        name={name}
        maxLength={maxLength}
        value={value}
        placeholder={placeholder}
        required={required}
        aria-invalid={ariaInvalid || undefined}
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={showList}
        aria-controls={showList ? listId : undefined}
        aria-activedescendant={
          showList && activeIndex >= 0 ? `${listId}-opt-${activeIndex}` : undefined
        }
        onFocus={() => {
          setFocused(true);
          setDismissed(false);
        }}
        onBlur={() => {
          setFocused(false);
          setActiveIndex(-1);
        }}
        onChange={(e) => {
          setValue(e.target.value);
          setDismissed(false);
          setActiveIndex(-1);
        }}
        onKeyDown={handleKeyDown}
      />

      {showList && (
        <ul id={listId} role="listbox" className="suggest-input__list">
          {matches.map((item, idx) => (
            <li
              key={item.value}
              id={`${listId}-opt-${idx}`}
              role="option"
              aria-selected={idx === activeIndex}
              data-active={idx === activeIndex ? "true" : "false"}
              className="suggest-input__option"
              onMouseEnter={() => setActiveIndex(idx)}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(item.value);
              }}
            >
              {item.value}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
