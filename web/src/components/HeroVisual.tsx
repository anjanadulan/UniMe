"use client";

import { useEffect, useRef } from "react";

export default function HeroVisual() {
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (reduced || !fine) return;

    const hero = stage.closest(".hero") ?? stage;
    let targetX = 0;
    let targetY = 0;
    let curX = 0;
    let curY = 0;
    let raf = 0;

    const animate = () => {
      raf = 0;
      curX += (targetX - curX) * 0.1;
      curY += (targetY - curY) * 0.1;
      stage.style.setProperty("--tilt-x", `${curX.toFixed(2)}deg`);
      stage.style.setProperty("--tilt-y", `${curY.toFixed(2)}deg`);

      if (Math.abs(targetX - curX) > 0.03 || Math.abs(targetY - curY) > 0.03) {
        raf = requestAnimationFrame(animate);
      }
    };

    const kick = () => {
      if (!raf) raf = requestAnimationFrame(animate);
    };

    const onMove = (e: Event) => {
      const pe = e as PointerEvent;
      if (pe.pointerType === "touch") return;
      const r = stage.getBoundingClientRect();
      const nx = Math.max(-1, Math.min(1, ((pe.clientX - r.left) / Math.max(1, r.width)) * 2 - 1));
      const ny = Math.max(-1, Math.min(1, ((pe.clientY - r.top) / Math.max(1, r.height)) * 2 - 1));
      targetY = nx * 9;
      targetX = -ny * 7;
      kick();
    };

    const onLeave = () => {
      targetX = 0;
      targetY = 0;
      kick();
    };

    hero.addEventListener("pointermove", onMove, { passive: true });
    hero.addEventListener("pointerleave", onLeave);

    return () => {
      hero.removeEventListener("pointermove", onMove);
      hero.removeEventListener("pointerleave", onLeave);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div className="hero-stage-3d" ref={stageRef} aria-label="UniMe platform pillars overview">
      {/* Subtle architectural blueprint grid & animated signal traces */}
      <svg className="hero-blueprint" viewBox="0 0 540 420" fill="none" aria-hidden="true">
        <defs>
          <pattern id="bp-grid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M 32 0 L 0 0 0 32" stroke="currentColor" strokeOpacity="0.09" strokeWidth="1" />
            <circle cx="0" cy="0" r="1.2" fill="currentColor" fillOpacity="0.18" />
          </pattern>
          <radialGradient id="bp-fade" cx="50%" cy="50%" r="54%">
            <stop offset="0%" stopColor="#fff" stopOpacity="1" />
            <stop offset="72%" stopColor="#fff" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
          <mask id="bp-mask">
            <rect width="540" height="420" fill="url(#bp-fade)" />
          </mask>
        </defs>

        <g mask="url(#bp-mask)">
          <rect width="540" height="420" fill="url(#bp-grid)" />

          {/* Isometric architectural axes */}
          <path d="M 48 250 L 270 122 L 492 250 L 270 378 Z" stroke="currentColor" strokeOpacity="0.13" strokeWidth="1" strokeDasharray="4 5" />
          <path d="M 110 250 L 270 158 L 430 250 L 270 342 Z" stroke="currentColor" strokeOpacity="0.1" strokeWidth="1" />

          {/* Animated circuit / campus signal traces */}
          <path className="bp-trace" d="M 74 282 L 154 282 L 194 242 L 298 242" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
          <path className="bp-pulse bp-pulse--1" d="M 74 282 L 154 282 L 194 242 L 298 242" stroke="var(--action)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

          <path className="bp-trace" d="M 468 148 L 392 148 L 352 188 L 260 188" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
          <path className="bp-pulse bp-pulse--2" d="M 468 148 L 392 148 L 352 188 L 260 188" stroke="var(--action)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

          <path className="bp-trace" d="M 270 72 L 270 132 L 328 166" stroke="currentColor" strokeOpacity="0.18" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
          <path className="bp-pulse bp-pulse--3" d="M 270 72 L 270 132 L 328 166" stroke="var(--action)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

          {/* Blueprint junction nodes */}
          <circle cx="74" cy="282" r="3" fill="var(--p-bg)" stroke="var(--action)" strokeWidth="1.5" />
          <circle cx="468" cy="148" r="3" fill="var(--p-bg)" stroke="var(--action)" strokeWidth="1.5" />
          <circle cx="270" cy="72" r="3" fill="var(--p-bg)" stroke="var(--action)" strokeWidth="1.5" />
          <circle cx="194" cy="242" r="2.5" fill="var(--action)" fillOpacity="0.55" />
          <circle cx="352" cy="188" r="2.5" fill="var(--action)" fillOpacity="0.55" />
        </g>

        {/* Minimal corner blueprint registration marks */}
        <g stroke="currentColor" strokeOpacity="0.28" strokeWidth="1.2">
          <path d="M 18 28 V 18 H 28" />
          <path d="M 522 28 V 18 H 512" />
          <path d="M 18 392 V 402 H 28" />
          <path d="M 522 392 V 402 H 512" />
        </g>
        <text x="34" y="25" className="bp-meta">UNIME // CAMPUS PILOT</text>
        <text x="506" y="400" textAnchor="end" className="bp-meta">LK · 01</text>
      </svg>

      {/* 3D Isometric floating vector stack */}
      <div className="iso-scene">
        <div className="iso-rig">
          {/* Layer 1: Ground shadow plate */}
          <div className="iso-shadow" aria-hidden="true" />

          {/* Layer 2: Boarding & Campus Life (bottom-right depth) */}
          <a className="iso-card iso-card--campus" href="#status">
            <span className="iso-card__float">
              <span className="iso-card__head">
                <span className="iso-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none">
                    <path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
                    <circle cx="12" cy="10" r="2.5" stroke="currentColor" strokeWidth="1.7" />
                  </svg>
                </span>
                <span className="iso-tag">Later stage</span>
              </span>
              <span className="iso-card__title">Boarding &amp; rentals</span>
              <span className="iso-card__meta">Campus housing &amp; shared gear</span>
            </span>
          </a>

          {/* Layer 3: IoT & Electronics (lower-left) */}
          <a className="iso-card iso-card--iot" href="#iot">
            <span className="iso-card__float">
              <span className="iso-card__head">
                <span className="iso-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none">
                    <rect x="7" y="7" width="10" height="10" rx="2" stroke="currentColor" strokeWidth="1.7" />
                    <path d="M10 4v3M14 4v3M10 17v3M14 17v3M4 10h3M4 14h3M17 10h3M17 14h3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                    <circle cx="12" cy="12" r="1.5" fill="currentColor" />
                  </svg>
                </span>
                <span className="iso-led" aria-hidden="true" />
              </span>
              <span className="iso-card__title">IoT &amp; electronics</span>
              <span className="iso-bars" aria-hidden="true">
                <span style={{ width: "78%" }} />
                <span style={{ width: "52%" }} />
              </span>
            </span>
          </a>

          {/* Layer 4: Coding & Web/Apps (center primary card) */}
          <a className="iso-card iso-card--coding" href="#coding">
            <span className="iso-card__float">
              <span className="iso-card__head">
                <span className="iso-icon iso-icon--solid" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none">
                    <path d="m8.5 8.5-3.5 3.5 3.5 3.5M15.5 8.5 19 12l-3.5 3.5M13.5 6.5l-3 11" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                <span className="iso-tag">Peer support</span>
              </span>
              <span className="iso-card__title">Coding &amp; web apps</span>
              <span className="iso-code" aria-hidden="true">
                <span><i>const</i> pilot = &quot;campus&quot;;</span>
                <span><i>debug</i>(code, setup);<b className="iso-cursor" /></span>
              </span>
            </span>
          </a>

          {/* Layer 5: Tech Marketplace (elevated dark-teal focal card) */}
          <a className="iso-card iso-card--market" href="#tech-marketplace">
            <span className="iso-card__float">
              <span className="iso-card__head">
                <span className="iso-icon iso-icon--inv" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none">
                    <path d="M4 7.5 12 3l8 4.5v9L12 21l-8-4.5v-9Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
                    <path d="M4 7.5 12 12l8-4.5M12 12v9" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
                  </svg>
                </span>
                <span className="iso-pill-inv">Pilot</span>
              </span>
              <span className="iso-card__title">Tech marketplace</span>
              <span className="iso-card__meta">Kits, laptops &amp; study gear</span>
            </span>
          </a>
        </div>
      </div>
    </div>
  );
}
