"use client";

import { useEffect, useRef, useState } from "react";
import Brand from "./Brand";

const links = [
  { href: "#coding", label: "Coding" },
  { href: "#web-apps", label: "Web & apps" },
  { href: "#iot", label: "IoT" },
  { href: "#computer-setup", label: "Computer setup" },
  { href: "#it-tutoring", label: "IT tutoring" },
  { href: "#tech-marketplace", label: "Tech marketplace" },
];

export default function Navbar({ surveyUrl }: { surveyUrl: string }) {
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const cur = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
    setTheme(cur);
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      document.documentElement.dataset.tone = next;
      try {
        localStorage.setItem("unime-theme", next);
      } catch {
        /* storage unavailable */
      }
      return next;
    });
  };

  return (
    <header
      className="site-header"
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          setOpen(false);
          toggle.current?.focus();
        }
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <a className="skip-link" href="#top" onClick={() => setOpen(false)}>Skip to content</a>
      <div className="wrap site-header__bar">
        <a className="nav__logo" href="#top" aria-label="UniMe home" onClick={() => setOpen(false)}><Brand /></a>
        <nav id="unime-navigation" className="site-header__links" data-open={open} aria-label="Main navigation">
          {links.map((link) => (
            <a key={link.href} href={link.href} onClick={() => setOpen(false)}>{link.label}</a>
          ))}
          <a className="site-header__mobile-status" href="#status" onClick={() => setOpen(false)}>Development status</a>
          <a
            className="site-header__mobile-cta"
            href={surveyUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpen(false)}
          >
            Vote what launches first (~3 min) <span aria-hidden="true">↗</span>
          </a>
        </nav>
        <div className="site-header__controls">
          <a
            className="site-header__cta"
            href={surveyUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpen(false)}
          >
            <span className="site-header__cta-dot" aria-hidden="true" />
            Vote now <span aria-hidden="true">↗</span>
          </a>
          <button
            className="site-header__theme"
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            aria-pressed={theme === "dark"}
            title={theme === "dark" ? "Light mode" : "Dark mode"}
          >
            {theme === "dark" ? (
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="4.2" stroke="currentColor" strokeWidth="1.8" />
                <path d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            ) : (
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M20.2 14.6A8.5 8.5 0 1 1 9.4 3.8a6.8 6.8 0 0 0 10.8 10.8Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
              </svg>
            )}
          </button>
          <button
            ref={toggle}
            className="site-header__toggle"
            type="button"
            aria-label={open ? "Close navigation" : "Open navigation"}
            aria-expanded={open}
            aria-controls="unime-navigation"
            onClick={() => setOpen(!open)}
          >
            {open ? "Close" : "Menu"}
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
              <path d={open ? "M4 4l10 10M14 4L4 14" : "M2 5h14M2 13h14"} stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </div>
      <div className="scroll-progress" aria-hidden="true"><span className="scroll-progress__bar" /></div>
    </header>
  );
}
