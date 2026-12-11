"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Brand from "./Brand";
import ProfileMenu, { type ProfileMenuIdentity } from "./ProfileMenu";
import SiteFooter from "./SiteFooter";
import type { UserProfile } from "@/db/schema";

type AccountShellProps = {
  children: React.ReactNode;
  rightSlot?: React.ReactNode;
  profile?: ProfileMenuIdentity & { accountStatus: UserProfile["accountStatus"] };
  pageClassName?: string;
};

export default function AccountShell({
  children,
  rightSlot,
  profile,
  pageClassName,
}: AccountShellProps) {
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const cur = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
    setTheme(cur);
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      document.documentElement.dataset.tone = next;
      document
        .querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
        .forEach((m) => {
          m.content = next === "dark" ? "#081311" : "#fafcfb";
        });
      try {
        localStorage.setItem("unime-theme", next);
      } catch {
        /* storage unavailable */
      }
      return next;
    });
  };

  return (
    <div className={`account-page${pageClassName ? ` ${pageClassName}` : ""}`}>
      <header className="site-header">
        <div className="wrap site-header__bar">
          <Link className="nav__logo" href="/" aria-label="UniMe home">
            <Brand />
          </Link>
          <div className="account-header__right">
            {profile && <ProfileMenu profile={profile} />}
            {rightSlot}
            <button
              className="site-header__theme"
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              aria-pressed={theme === "dark"}
            >
              {theme === "dark" ? (
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <circle cx="12" cy="12" r="4.2" stroke="currentColor" strokeWidth="1.8" />
                  <path
                    d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
              ) : (
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M20.2 14.6A8.5 8.5 0 1 1 9.4 3.8a6.8 6.8 0 0 0 10.8 10.8Z"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
            </button>
          </div>
        </div>
      </header>
      <main className="account-main">
        <div className="wrap">{children}</div>
      </main>
      <SiteFooter />
    </div>
  );
}
