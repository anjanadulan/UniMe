"use client";

import Link from "next/link";
import { authClient } from "@/lib/auth/client";

export default function NavbarAccountLink({
  mobile = false,
  onNavigate,
}: {
  mobile?: boolean;
  onNavigate?: () => void;
}) {
  const { data } = authClient.useSession();
  const signedIn = Boolean(data?.user);

  if (signedIn) {
    return (
      <>
        <Link
          href="/chat"
          className={mobile ? "site-header__mobile-status" : "site-header__account"}
          onClick={onNavigate}
        >
          Chat
        </Link>
        <Link
          href="/settings/profile"
          className={mobile ? "site-header__mobile-status" : "site-header__account"}
          onClick={onNavigate}
        >
          Account
        </Link>
      </>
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
