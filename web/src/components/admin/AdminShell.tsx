"use client";

import { Activity, ArrowLeft, Bot, Building2, ChevronDown, ClipboardCheck, LayoutDashboard, Menu, MessageSquare, Moon, PanelLeftClose, PanelLeftOpen, Search, ShieldCheck, ShoppingBag, Sun, Users, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Brand from "@/components/Brand";
import ProfileMenu, { type ProfileMenuIdentity } from "@/components/ProfileMenu";
import { roadmap } from "@/lib/admin/roadmap";
import AdminNotice from "./AdminNotice";
import { placeholders } from "@/lib/placeholders";

const links = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/users", label: "Users & roles", icon: Users },
  { href: "/admin/universities", label: "Universities", icon: Building2 },
  { href: "/admin/verifications", label: "Verifications", icon: ClipboardCheck },
  { href: "/admin/chat", label: "Campus Chat", icon: MessageSquare },
  { href: "/admin/ai", label: "UniMe AI", icon: Bot },
  { href: "/admin/marketplace", label: "Marketplace", icon: ShoppingBag },
  { href: "/admin/moderation", label: "Moderation log", icon: Activity },
];

export default function AdminShell({ profile, pending, children }: {
  profile: ProfileMenuIdentity;
  pending: number;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const drawer = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const [compact, setCompact] = useState(false);
  const [dark, setDark] = useState(false);
  const current = links.find((link) => link.href === pathname)?.label ??
    roadmap.find((item) => pathname.endsWith(`/${item.slug}`))?.title ?? "Dashboard";

  useEffect(() => {
    setDark(document.documentElement.dataset.theme === "dark");
    const onShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        drawer.current?.close();
        search.current?.focus();
      }
    };
    window.addEventListener("keydown", onShortcut);
    return () => window.removeEventListener("keydown", onShortcut);
  }, []);

  function toggleTheme() {
    const next = dark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    document.documentElement.dataset.tone = next;
    const color = next === "dark" ? "#081311" : "#fafcfb";
    document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
      meta.content = color;
    });
    try { localStorage.setItem("unime-theme", next); } catch { /* storage unavailable */ }
    setDark(!dark);
  }

  function navigation(onNavigate?: () => void, iconsOnly = false) {
    return (
      <>
        <div className="admin-sidebar-brand"><Link href="/admin" aria-label="UniMe Admin overview" onClick={onNavigate}>{iconsOnly ? <ShieldCheck size={21} aria-hidden /> : <Brand />}</Link><span className="admin-badge">Admin</span></div>
        <nav aria-label="Dashboard">
          <p className="admin-nav-label">{iconsOnly ? "Live" : "Live operations"}</p>
          {links.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} title={label} aria-label={label} aria-current={href === pathname ? "page" : undefined} onClick={onNavigate}>
              <Icon size={17} aria-hidden /><span className="admin-nav-text">{label}</span>
              {href === "/admin/verifications" && pending > 0 && <span className="admin-badge" aria-label={`${pending} pending`}>{pending}</span>}
            </Link>
          ))}
          <details className="admin-roadmap-nav" open>
            <summary><span>{iconsOnly ? "Soon" : "Coming soon"}</span><ChevronDown size={14} aria-hidden /></summary>
            {roadmap.map(({ slug, title, short, icon: Icon }) => {
              const href = `/admin/coming-soon/${slug}`;
              return (
                <Link key={slug} href={href} aria-label={title + ", coming soon"} title={title} aria-current={href === pathname ? "page" : undefined} onClick={onNavigate}>
                  <Icon size={17} aria-hidden /><span className="admin-nav-text">{short}</span><span className="admin-badge">Soon</span>
                </Link>
              );
            })}
          </details>
        </nav>
        <div className="admin-sidebar-footer">
          <Link className="admin-back" href="/" title="Back to UniMe" aria-label="Back to UniMe" onClick={onNavigate}><ArrowLeft size={17} aria-hidden /><span className="admin-nav-text">Back to UniMe</span></Link>
        </div>
      </>
    );
  }

  return (
    <div className={`admin-shell${compact ? " admin-shell--compact" : ""}`}>
      <a className="admin-skip" href="#admin-content">Skip to content</a>
      <aside className="admin-sidebar">{navigation(undefined, compact)}</aside>
      <dialog
        className="admin-sidebar-drawer lg-glass"
        data-glass=""
        data-lg-refraction="16"
        data-lg-bezel="18"
        data-lg-blur="3"
        ref={drawer}
        aria-label="Dashboard navigation"
        onClick={(event) => {
        if (event.target === event.currentTarget) drawer.current?.close();
      }}>
        <div className="admin-drawer-inner">
          <button type="button" className="admin-icon admin-drawer-close" onClick={() => drawer.current?.close()} aria-label="Close navigation"><X size={20} /></button>
          <form className="admin-drawer-search" action="/admin/users" role="search" aria-label="Search all users" onSubmit={() => drawer.current?.close()}>
            <Search size={16} aria-hidden /><input name="q" type="search" enterKeyHint="search" autoCapitalize="none" autoCorrect="off" aria-label="Search all users" placeholder={placeholders.userSearch} maxLength={100} />
          </form>
          {navigation(() => drawer.current?.close())}
        </div>
      </dialog>
      <div className="admin-workspace">
        <header
          className="admin-topbar lg-glass"
          data-glass=""
          data-lg-refraction="12"
          data-lg-bezel="14"
          data-lg-blur="3"
        >
          <button type="button" className="admin-icon admin-mobile-nav" aria-label="Open navigation" onClick={() => drawer.current?.showModal()}><Menu size={20} /></button>
          <button type="button" className="admin-icon admin-desktop-nav" aria-label={compact ? "Expand sidebar" : "Collapse sidebar"} aria-pressed={compact} onClick={() => setCompact(!compact)}>
            {compact ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
          </button>
          <div className="admin-crumb"><Link href="/admin">Admin</Link><span aria-hidden>/</span><b>{current}</b></div>
          <form className="admin-global-search" action="/admin/users" role="search" aria-label="Search all users">
            <Search size={16} aria-hidden /><input ref={search} name="q" type="search" enterKeyHint="search" autoCapitalize="none" autoCorrect="off" aria-label="Search all users" placeholder={placeholders.userSearch} maxLength={100} />
            <kbd aria-hidden>Ctrl K</kbd>
          </form>
          <button type="button" className="admin-icon" aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} onClick={toggleTheme}>
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <ProfileMenu profile={profile} />
        </header>
        <AdminNotice>
          <main className="admin-content" id="admin-content" tabIndex={-1}>{children}</main>
        </AdminNotice>
      </div>
    </div>
  );
}
