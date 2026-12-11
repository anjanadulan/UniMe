"use client";

import gsap from "gsap";

/**
 * Scrolls the first invalid element into view, optionally focuses its first interactive control,
 * and triggers a crisp horizontal GSAP shake animation (respecting prefers-reduced-motion).
 */
export function shakeElements(
  elements: Array<HTMLElement | null | undefined>,
  options?: { focusFirst?: boolean }
): void {
  const targets = elements.filter((el): el is HTMLElement => Boolean(el));
  if (targets.length === 0 || typeof window === "undefined") return;

  const first = targets[0];
  first.scrollIntoView({ behavior: "smooth", block: "center" });

  if (options?.focusFirst !== false) {
    const focusable = first.matches(
      'input:not([tabindex="-1"]), button[role="combobox"], button:not([disabled]), textarea, select'
    )
      ? first
      : first.querySelector<HTMLElement>(
          'input:not([tabindex="-1"]):not([type="hidden"]), button[role="combobox"], textarea, select, button[type="submit"]:not([disabled])'
        );
    focusable?.focus({ preventScroll: true });
  }

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return;
  }

  gsap.killTweensOf(targets);
  gsap.fromTo(
    targets,
    { x: 0 },
    {
      keyframes: [
        { x: -9, duration: 0.055 },
        { x: 8, duration: 0.055 },
        { x: -6, duration: 0.055 },
        { x: 5, duration: 0.055 },
        { x: -3, duration: 0.05 },
        { x: 2, duration: 0.05 },
        { x: 0, duration: 0.06 },
      ],
      ease: "power2.out",
      clearProps: "transform,translate,rotate,scale",
    }
  );
}
