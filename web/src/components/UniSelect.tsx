"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";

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
  searchPlaceholder = "Search by name or code (e.g. UOM, NIBM, SLIIT)…",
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
  const [activeIndex, setActiveIndex] = useState(-1);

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

  useEffect(() => {
    if (!open) return;

    const handleOutside = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      const idx = filtered.all.findIndex((o) => o.value === value);
      setActiveIndex(idx >= 0 ? idx : filtered.all.length > 0 ? 0 : -1);
      if (searchable) {
        requestAnimationFrame(() => searchRef.current?.focus());
      }
    } else {
      setQuery("");
      setActiveIndex(-1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setActiveIndex(filtered.all.length > 0 ? 0 : -1);
  }, [query, open, filtered.all.length]);

  useEffect(() => {
    if (open && activeIndex >= 0) {
      optionRefs.current[activeIndex]?.scrollIntoView({ block: "nearest" });
    }
  }, [activeIndex, open]);

  const selectValue = (nextValue: string) => {
    onChange(nextValue);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyNavigation = (event: React.KeyboardEvent) => {
    const count = filtered.all.length;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      if (count > 0) setActiveIndex((prev) => (prev + 1) % count);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      if (count > 0) setActiveIndex((prev) => (prev - 1 + count) % count);
    } else if (event.key === "Enter" && open && activeIndex >= 0) {
      event.preventDefault();
      const target = filtered.all[activeIndex];
      if (target) selectValue(target.value);
    } else if (event.key === "Tab" && open) {
      setOpen(false);
    }
  };

  return (
    <div
      ref={rootRef}
      className="uniselect"
      data-open={open ? "true" : "false"}
      data-invalid={invalid ? "true" : "false"}
      onKeyDown={handleKeyNavigation}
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
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={listboxId}
        aria-invalid={invalid || undefined}
        className="uniselect__trigger"
        data-empty={!selectedOption ? "true" : "false"}
        onClick={() => setOpen((prev) => !prev)}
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
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Filter options"
              />
              {query && (
                <button
                  type="button"
                  className="uniselect__search-clear"
                  aria-label="Clear search"
                  onClick={() => {
                    setQuery("");
                    searchRef.current?.focus();
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}

          <div
            id={listboxId}
            role="listbox"
            className="uniselect__list"
            aria-labelledby={triggerId}
          >
            {filtered.regular.length === 0 && searchable && query.trim() && (
              <div className="uniselect__empty">
                No listed university matches “{query.trim()}”. Pick “Other university / institute” below.
              </div>
            )}

            {filtered.regular.map((opt, idx) => {
              const isSelected = opt.value === value;
              const isActive = idx === activeIndex;
              return (
                <button
                  key={opt.value}
                  ref={(el) => {
                    optionRefs.current[idx] = el;
                  }}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  data-selected={isSelected ? "true" : "false"}
                  data-active={isActive ? "true" : "false"}
                  className="uniselect__option"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => selectValue(opt.value)}
                >
                  <span className="uniselect__option-main">
                    <span className="uniselect__option-label">{opt.label}</span>
                    {opt.badge && (
                      <span className="uniselect__badge">{opt.badge}</span>
                    )}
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
            })}

            {filtered.pinned.length > 0 && (
              <div className="uniselect__pinned">
                {filtered.pinned.map((opt, pinnedIdx) => {
                  const idx = filtered.regular.length + pinnedIdx;
                  const isSelected = opt.value === value;
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={opt.value}
                      ref={(el) => {
                        optionRefs.current[idx] = el;
                      }}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      data-selected={isSelected ? "true" : "false"}
                      data-active={isActive ? "true" : "false"}
                      className="uniselect__option uniselect__option--pinned"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => selectValue(opt.value)}
                    >
                      <span className="uniselect__option-main">
                        <span className="uniselect__option-label">{opt.label}</span>
                        {opt.badge && (
                          <span className="uniselect__badge">{opt.badge}</span>
                        )}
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
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
