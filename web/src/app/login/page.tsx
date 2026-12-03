import type { Metadata } from "next";
import Link from "next/link";
import AccountShell from "@/components/AccountShell";
import { isAuthConfigured } from "@/lib/auth/auth";
import LoginForm from "./LoginForm";

export const metadata: Metadata = {
  title: "Sign in — UniMe",
  description: "Sign in to your UniMe student account with Google.",
  robots: { index: false, follow: false },
};

type LoginPageProps = {
  searchParams: Promise<{ next?: string; error?: string }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const nextPath =
    params.next && params.next.startsWith("/") && !params.next.startsWith("//")
      ? params.next
      : "/settings/profile";

  return (
    <AccountShell
      rightSlot={
        <Link className="account-nav-link" href="/">
          Back to home
        </Link>
      }
    >
      <LoginForm
        configured={isAuthConfigured()}
        nextPath={nextPath}
        initialError={params.error}
      />
    </AccountShell>
  );
}
