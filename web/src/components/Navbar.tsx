"use client";

import { useRef, useState } from "react";
import Brand from "./Brand";

const links = [
  { href: "#coding", label: "Coding" },
  { href: "#web-apps", label: "Web & apps" },
  { href: "#iot", label: "IoT" },
  { href: "#computer-setup", label: "Computer setup" },
  { href: "#it-tutoring", label: "IT tutoring" },
  { href: "#tech-marketplace", label: "Tech marketplace" },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);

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
        </nav>
        <a className="site-header__status" href="#status" onClick={() => setOpen(false)}>
          <span aria-hidden="true" />In development
        </a>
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
      <div className="scroll-progress" aria-hidden="true"><span className="scroll-progress__bar" /></div>
    </header>
  );
}
