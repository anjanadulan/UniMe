"use client";

import { Popover } from "@base-ui/react/popover";
import { ChevronDown, LayoutDashboard, LogOut, MessageCircle, Settings, Sparkles, UserRound } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { signOutAction } from "@/app/auth/actions";
import StudentAvatar from "@/components/StudentAvatar";
import type { UserProfile } from "@/db/schema";
import { authClient } from "@/lib/auth/client";
import "@/styles/profile-menu.css";

export type ProfileMenuIdentity = Pick<UserProfile, "role" | "handle" | "displayName" | "avatarUrl" | "avatarSeed">;

export default function ProfileMenu({ profile, onNavigate }: {
  profile: ProfileMenuIdentity & { accountStatus?: UserProfile["accountStatus"] };
  onNavigate?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const navigate = () => { setOpen(false); onNavigate?.(); };
  const isActiveAdmin = profile.role === "admin" && (!profile.accountStatus || profile.accountStatus === "active");

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    setOpen(false);
    onNavigate?.();
    try {
      await authClient.signOut();
    } catch {
      try {
        await signOutAction();
      } catch {
        /* redirect or fallback handled below */
      }
    }
    window.location.assign("/");
  };

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger className="profile-menu-trigger" aria-label={`Profile menu for ${profile.displayName}`}>
        <StudentAvatar {...profile} size={32} />
        <span className="profile-menu-trigger__label">
          {profile.handle ? `@${profile.handle}` : profile.displayName}
        </span>
        <ChevronDown className="profile-menu-trigger__chevron" size={14} aria-hidden />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner className="profile-menu-positioner" align="end" sideOffset={8}>
          <Popover.Popup className="profile-menu-popup">
            <div className="profile-menu-header">
              <Popover.Title className="profile-menu-name">{profile.displayName}</Popover.Title>
              <div className="profile-menu-meta">
                {profile.handle && <span>@{profile.handle}</span>}
                {isActiveAdmin && <span className="profile-menu-role">Admin</span>}
              </div>
            </div>
            {isActiveAdmin && (
              <div className="profile-menu-section">
                <Link className="profile-menu-dashboard" href="/admin" onClick={navigate}>
                  <LayoutDashboard />To dashboard
                </Link>
              </div>
            )}
            <div className="profile-menu-section">
              <Link href="/settings/profile" onClick={navigate}><Settings />Profile settings</Link>
              {profile.handle && <Link href={`/u/${profile.handle}`} onClick={navigate}><UserRound />Public profile</Link>}
              <Link href="/chat" onClick={navigate}><MessageCircle />Campus Chat</Link>
              <Link href="/ai" onClick={navigate}><Sparkles />UniMe AI</Link>
            </div>
            <div className="profile-menu-section profile-menu-section--footer">
              <button
                type="button"
                className="profile-menu-signout"
                onClick={() => void handleSignOut()}
                disabled={signingOut}
              >
                <LogOut />
                {signingOut ? "Signing out…" : "Sign out"}
              </button>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
