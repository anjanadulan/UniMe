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

  const href = signedIn ? "/settings/profile" : "/login";
  const label = signedIn ? "Account" : "Sign in";

  return (
    <Link
      href={href}
      className={mobile ? "site-header__mobile-status" : "site-header__account"}
      onClick={onNavigate}
    >
      {label}
    </Link>
  );
}
