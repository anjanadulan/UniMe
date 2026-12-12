"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { placeholders } from "@/lib/placeholders";

export type SelectOption = {
  value: string;
  label: string;
  badge?: string;
  keywords?: string;
  pinned?: boolean;
};

type UniSelectProps = {
  name: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  searchable?: boolean;
  required?: boolean;
  invalid?: boolean;
  id?: string;
};

export default function UniSelect({
  name,
  value,
  onChange,
  options,
  placeholder = "Select an option",
  searchPlaceholder = placeholders.universitySearch,
  searchable = false,
  required = false,
  invalid = false,
  id,
}: UniSelectProps) {
  const autoId = useId();
  const triggerId = id ?? `uniselect-trigger-${autoId}`;
  const listboxId = `uniselect-list-${autoId}`;

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeValue, setActiveValue] = useState<string | null>(null);

  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const regular = options.filter((o) => !o.pinned);
    const pinned = options.filter((o) => o.pinned);

    if (!q) {
      return { regular, pinned, all: [...regular, ...pinned] };
    }

    const matchedRegular = regular.filter((o) => {
      const hay = `${o.label} ${o.badge ?? ""} ${o.keywords ?? ""}`.toLowerCase();
      return hay.includes(q);
    });

    return {
      regular: matchedRegular,
      pinned,
      all: [...matchedRegular, ...pinned],
    };
  }, [options, query]);

  // Retain the selected campus on open. Only a new search resets to the first match.
  const preferred = activeValue ?? (query.trim() ? null : value);
  const activeIndex = open && filtered.all.length
    ? Math.max(0, filtered.all.findIndex((opt) => opt.value === preferred))
    : -1;
  const optionId = (opt: SelectOption) => `${listboxId}-option-${encodeURIComponent(opt.value)}`;
  const activeId = activeIndex >= 0 ? optionId(filtered.all[activeIndex]) : undefined;
  const other = filtered.pinned.find((opt) => opt.value === "__other__");

  const closeMenu = useCallback(() => {
    setOpen(false);
    setQuery("");
    setActiveValue(null);
  }, []);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) closeMenu();
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open, closeMenu]);

  useEffect(() => {
    if (activeIndex >= 0) {
      optionRefs.current[activeIndex]?.scrollIntoView({ block: "nearest" });
    }
  }, [activeIndex, activeId]);

  const selectValue = (nextValue: string) => {
    onChange(nextValue);
    closeMenu();
    triggerRef.current?.focus();
  };

  const handleKeyNavigation = (event: React.KeyboardEvent) => {
    if (event.nativeEvent.isComposing) return;
    const count = filtered.all.length;
    const { key } = event;
    if (key === "ArrowDown" || key === "ArrowUp") {
      event.preventDefault();
      event.stopPropagation();
      if (!open) {
        if (!selectedOption && count && key === "ArrowUp") {
          setActiveValue(filtered.all[count - 1].value);
        }
        setOpen(true);
      } else if (count) {
        const delta = key === "ArrowDown" ? 1 : -1;
        setActiveValue(filtered.all[(activeIndex + delta + count) % count].value);
      }
    } else if (open && (key === "Home" || key === "End") && !query) {
      // With search text, leave Home/End to the native input caret.
      event.preventDefault();
      event.stopPropagation();
      if (count) setActiveValue(filtered.all[key === "Home" ? 0 : count - 1].value);
    } else if (open && (key === "Enter" || (key === " " && !searchable))) {
      event.preventDefault();
      event.stopPropagation();
      const target = filtered.all[activeIndex];
      if (target) selectValue(target.value);
    } else if (open && key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeMenu();
      triggerRef.current?.focus();
    } else if (open && key === "Tab") {
      // Continue native tab order from the trigger, not from a removed input.
      triggerRef.current?.focus();
      closeMenu();
    }
  };

  const renderOption = (opt: SelectOption, idx: number) => {
    const isSelected = opt.value === value;
    return (
      <button
        key={opt.value}
        id={optionId(opt)}
        ref={(el) => { optionRefs.current[idx] = el; }}
        type="button"
        role="option"
        tabIndex={-1}
        aria-selected={isSelected}
        data-selected={isSelected ? "true" : "false"}
        data-active={idx === activeIndex ? "true" : "false"}
        className={opt.pinned ? "uniselect__option uniselect__option--pinned" : "uniselect__option"}
        onMouseDown={(event) => event.preventDefault()}
        onMouseMove={() => setActiveValue(opt.value)}
        onClick={() => selectValue(opt.value)}
      >
        <span className="uniselect__option-main">
          <span className="uniselect__option-label">{opt.label}</span>
          {opt.badge && <span className="uniselect__badge">{opt.badge}</span>}
        </span>
        {isSelected && (
          <svg
            className="uniselect__check"
            width="15"
            height="15"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M3.2 8.4L6.5 11.6L12.8 4.8"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </button>
    );
  };

  return (
    <div
      ref={rootRef}
      className="uniselect"
      data-open={open ? "true" : "false"}
      data-invalid={invalid ? "true" : "false"}
      onKeyDown={handleKeyNavigation}
      onBlur={(event) => {
        if (open && event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
          closeMenu();
        }
      }}
    >
      <input
        type="text"
        name={name}
        value={value}
        required={required}
        readOnly
        tabIndex={-1}
        aria-hidden="true"
        className="uniselect__native-value"
      />

      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        role={searchable && open ? undefined : "combobox"}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={open ? listboxId : undefined}
        aria-activedescendant={searchable ? undefined : activeId}
        aria-required={required && !(searchable && open) || undefined}
        aria-invalid={invalid || undefined}
        className="uniselect__trigger"
        data-empty={!selectedOption ? "true" : "false"}
        onClick={() => open ? closeMenu() : setOpen(true)}
      >
        <span className="uniselect__value">
          {selectedOption ? (
            <>
              <span className="uniselect__value-label">{selectedOption.label}</span>
              {selectedOption.badge && (
                <span className="uniselect__badge">{selectedOption.badge}</span>
              )}
            </>
          ) : (
            <span className="uniselect__placeholder">{placeholder}</span>
          )}
        </span>
        <svg
          className="uniselect__chevron"
          width="16"
          height="16"
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M4 6.25L8 10.25L12 6.25"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {open && (
        <div className="uniselect__popover">
          {searchable && (
            <div className="uniselect__search-wrap">
              <svg
                className="uniselect__search-icon"
                width="15"
                height="15"
                viewBox="0 0 20 20"
                fill="none"
                aria-hidden="true"
              >
                <circle
                  cx="9"
                  cy="9"
                  r="6"
                  stroke="currentColor"
                  strokeWidth="1.7"
                />
                <path
                  d="M13.6 13.6L17.2 17.2"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
              </svg>
              <input
                ref={searchRef}
                type="text"
                className="uniselect__search"
                placeholder={searchPlaceholder}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveValue(null);
                }}
                autoFocus
                role="combobox"
                aria-label={searchPlaceholder}
                aria-expanded="true"
                aria-controls={listboxId}
                aria-autocomplete="list"
                aria-activedescendant={activeId}
                aria-required={required || undefined}
                aria-invalid={invalid || undefined}
              />
              {query && (
                <button
                  type="button"
                  className="uniselect__search-clear"
                  aria-label="Clear search"
                  tabIndex={-1}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    setQuery("");
                    setActiveValue(null);
                    searchRef.current?.focus();
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}

          {filtered.regular.length === 0 && searchable && query.trim() && (
            <div className="uniselect__empty" role="status">
              No listed university matches “{query.trim()}”.
              {other && ` Pick “${other.label}” below.`}
            </div>
          )}
          <div
            id={listboxId}
            role="listbox"
            className="uniselect__list"
            aria-labelledby={triggerId}
          >
            {filtered.regular.map(renderOption)}
            {filtered.pinned.length > 0 && (
              <div className="uniselect__pinned" role="presentation">
                {filtered.pinned.map((opt, i) => renderOption(opt, filtered.regular.length + i))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
