import type { Metadata } from "next";
import { isAuthConfigured } from "@/lib/auth/auth";
import LoginForm from "./LoginForm";

export const metadata: Metadata = {
  title: "Sign in — UniMe",
  description: "Sign in or create your UniMe student account.",
  robots: { index: false, follow: false },
};

type LoginPageProps = {
  searchParams: Promise<{ next?: string; error?: string; mode?: string }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const nextPath =
    params.next && params.next.startsWith("/") && !params.next.startsWith("//")
      ? params.next
      : "/settings/profile";
  const initialMode =
    params.mode === "signup"
      ? "signup"
      : params.mode === "email"
        ? "signin"
        : null;

  return (
    <LoginForm
      configured={isAuthConfigured()}
      nextPath={nextPath}
      initialError={params.error}
      initialEmailMode={initialMode}
    />
  );
}
