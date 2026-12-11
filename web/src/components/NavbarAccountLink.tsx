"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth/client";
import ProfileMenu, { type ProfileMenuIdentity } from "./ProfileMenu";

export default function NavbarAccountLink({
  mobile = false,
  onNavigate,
}: {
  mobile?: boolean;
  onNavigate?: () => void;
}) {
  const { data } = authClient.useSession();
  const userId = data?.user.id;
  const [identity, setIdentity] = useState<{ userId: string; profile: ProfileMenuIdentity } | null>(null);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    let abort = new AbortController();

    const loadIdentity = () => {
      abort.abort();
      abort = new AbortController();
      fetch("/api/me/nav", { cache: "no-store", signal: abort.signal })
        .then(
          (response) =>
            (response.ok ? response.json() : null) as Promise<ProfileMenuIdentity | null>
        )
        .then((profile) => {
          if (profile && active && !abort.signal.aborted) {
            setIdentity({ userId, profile });
          }
        })
        .catch(() => {});
    };

    loadIdentity();
    window.addEventListener("unime:profile-updated", loadIdentity);

    return () => {
      active = false;
      abort.abort();
      window.removeEventListener("unime:profile-updated", loadIdentity);
    };
  }, [userId]);

  if (userId && identity?.userId === userId) {
    if (mobile) return null;
    return <ProfileMenu profile={identity.profile} onNavigate={onNavigate} />;
  }

  if (data?.user) {
    if (mobile) return null;
    return (
      <ProfileMenu profile={{
        role: "student", handle: null, displayName: data.user.name,
        avatarUrl: data.user.image ?? null, avatarSeed: userId ?? "",
      }} onNavigate={onNavigate} />
    );
  }

  return (
    <Link
      href="/login"
      className={mobile ? "site-header__mobile-status" : "site-header__account"}
      onClick={onNavigate}
    >
      Sign in
    </Link>
  );
}
