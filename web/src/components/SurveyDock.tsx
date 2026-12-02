"use client";

import { useEffect, useState } from "react";

export default function SurveyDock({ surveyUrl }: { surveyUrl: string }) {
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem("unime-dock-dismissed") === "1") {
        setDismissed(true);
        return;
      }
    } catch {
      /* storage unavailable */
    }

    let raf = 0;
    const update = () => {
      raf = 0;
      setVisible(window.scrollY > 280);
    };

    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    update();

    return () => {
      window.removeEventListener("scroll", onScroll);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);

  if (dismissed) return null;

  return (
    <aside
      className="survey-dock"
      data-visible={visible ? "true" : "false"}
      aria-label="Campus survey"
      aria-hidden={!visible}
    >
      <span className="survey-dock__dot" aria-hidden="true" />
      <span className="survey-dock__text">Which service do you need most?</span>
      <a
        className="survey-dock__cta"
        href={surveyUrl}
        target="_blank"
        rel="noopener noreferrer"
        tabIndex={visible ? 0 : -1}
      >
        Vote (~3 min) <span aria-hidden="true">↗</span>
      </a>
      <button
        type="button"
        className="survey-dock__close"
        aria-label="Dismiss survey prompt"
        tabIndex={visible ? 0 : -1}
        onClick={() => {
          setDismissed(true);
          try {
            sessionStorage.setItem("unime-dock-dismissed", "1");
          } catch {
            /* storage unavailable */
          }
        }}
      >
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
          <path d="M3.5 3.5l7 7M10.5 3.5l-7 7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </button>
    </aside>
  );
}
