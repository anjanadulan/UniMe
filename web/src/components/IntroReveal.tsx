"use client";

import { useEffect, useRef, useState } from "react";

export default function IntroReveal() {
  const [done, setDone] = useState(false);
  const [phase, setPhase] = useState<"draw" | "fill" | "morph" | "reveal">("draw");
  const lockupRef = useRef<HTMLDivElement>(null);
  const iconRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const html = document.documentElement;
    if (html.dataset.intro !== "active") {
      setDone(true);
      return;
    }

    const timers: Array<ReturnType<typeof setTimeout>> = [];
    const finishAll = () => {
      delete html.dataset.intro;
      setDone(true);
    };

    // Phase 2 (0.46s): Solid fill bloom + confident center hold
    timers.push(setTimeout(() => setPhase("fill"), 460));

    // Phase 3 (0.72s): Measure exact navbar SVG rect and glide cleanly up-left over empty stage
    timers.push(
      setTimeout(() => {
        const lockup = lockupRef.current;
        const introSvg = iconRef.current;
        const targetSvg = document.querySelector<SVGSVGElement>(".site-header .nav__logo svg");

        if (lockup && introSvg && targetSvg) {
          const introRect = introSvg.getBoundingClientRect();
          const targetRect = targetSvg.getBoundingClientRect();
          const lockupRect = lockup.getBoundingClientRect();

          const scale = targetRect.width / Math.max(1, introRect.width);
          const dx = targetRect.left - lockupRect.left;
          const dy =
            targetRect.top +
            targetRect.height / 2 -
            (lockupRect.top + lockupRect.height / 2);

          lockup.style.setProperty("--intro-tx", `${dx.toFixed(1)}px`);
          lockup.style.setProperty("--intro-ty", `${dy.toFixed(1)}px`);
          lockup.style.setProperty("--intro-scale", scale.toFixed(4));
        }

        setPhase("morph");
      }, 720)
    );

    // Phase 4 (1.08s): Logo landed — hand off to navbar, fade in nav links & reveal hero
    timers.push(
      setTimeout(() => {
        html.dataset.intro = "reveal";
        setPhase("reveal");
      }, 1080)
    );

    // Phase 5 (1.56s): Hero reveal finished — clear attribute & unmount splash cleanly
    timers.push(setTimeout(finishAll, 1560));

    // Hard failsafe
    timers.push(setTimeout(finishAll, 2200));

    return () => {
      timers.forEach((t) => clearTimeout(t));
    };
  }, []);

  if (done) return null;

  return (
    <div className="intro-splash" data-phase={phase} aria-hidden="true">
      <div className="intro-splash__backdrop" />
      <div className="intro-splash__glow" />
      <div className="intro-splash__lockup" ref={lockupRef}>
        <svg
          ref={iconRef}
          className="intro-splash__mark"
          viewBox="0 0 40 40"
          fill="none"
          aria-hidden="true"
        >
          <rect
            className="intro-splash__fill"
            width="40"
            height="40"
            rx="10"
            fill="#34d399"
          />
          <rect
            className="intro-splash__frame"
            x="1.25"
            y="1.25"
            width="37.5"
            height="37.5"
            rx="9"
            stroke="#34d399"
            strokeWidth="1.9"
          />
          <path
            className="intro-splash__u"
            d="M12 11v11a8 8 0 0 0 16 0V11"
            stroke="#051c17"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>

        <svg
          className="intro-splash__word-svg"
          viewBox="0 0 228 84"
          fill="none"
          aria-hidden="true"
        >
          <text
            className="intro-splash__word-stroke"
            x="0"
            y="67"
          >
            UniMe
          </text>
          <text
            className="intro-splash__word-fill"
            x="0"
            y="67"
          >
            UniMe
          </text>
        </svg>
      </div>
    </div>
  );
}
