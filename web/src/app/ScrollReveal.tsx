"use client";

import { useEffect } from "react";

export default function ScrollReveal() {
  useEffect(() => {
    const html = document.documentElement;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const bar = document.querySelector<HTMLElement>(".scroll-progress__bar");
    const heroInner = document.querySelector<HTMLElement>(".hero > .wrap > .hero-text");
    const items = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));

    if (reduced) {
      items.forEach((el) => el.classList.add("is-visible"));
      return;
    }

    // Arm reveal styles, then animate elements entering the viewport
    items.forEach((el) => el.classList.remove("is-visible"));
    html.classList.add("sr-ready");

    let raf = 0;
    const sync = () => {
      raf = 0;
      const vh = window.innerHeight;
      const y = window.scrollY;

      // Header scroll progress hairline
      if (bar) {
        const max = Math.max(1, html.scrollHeight - vh);
        const p = Math.min(1, Math.max(0, y / max));
        bar.style.transform = `scaleX(${p.toFixed(4)})`;
      }

      // Subtle hero scroll parallax & fade as user scrolls past hero
      if (heroInner) {
        const p = Math.min(1, Math.max(0, y / Math.max(300, vh * 0.85)));
        heroInner.style.transform = p > 0.002 ? `translate3d(0, ${(p * -32).toFixed(1)}px, 0)` : "";
        heroInner.style.opacity = p > 0.002 ? (1 - p * 0.65).toFixed(3) : "";
      }

      // Per-element in-frame reveal (and clean reset when scrolled back above)
      const atBottom = y + vh >= html.scrollHeight - 24;
      for (const el of items) {
        const r = el.getBoundingClientRect();
        if ((r.top <= vh * 0.88 && r.bottom >= 0) || (atBottom && r.top <= vh)) {
          el.classList.add("is-visible");
        } else if (r.top > vh + 40) {
          el.classList.remove("is-visible");
        }
      }
    };

    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(sync);
    };

    // Wait one paint after arming sr-ready so visible items on direct hash load also glide in
    const startRaf = requestAnimationFrame(() => {
      raf = requestAnimationFrame(sync);
    });

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);

    return () => {
      cancelAnimationFrame(startRaf);
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (heroInner) {
        heroInner.style.transform = "";
        heroInner.style.opacity = "";
      }
    };
  }, []);

  return null;
}
