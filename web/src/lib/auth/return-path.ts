const VALIDATION_ORIGIN = "https://unime.invalid";

// Return a canonical site-relative URL, never an origin or another auth step.
export function internalReturnPath(raw: unknown): string | null {
  if (
    typeof raw !== "string" ||
    !raw.startsWith("/") ||
    raw.startsWith("//") ||
    /[\\\u0000-\u001f\u007f]/.test(raw)
  ) {
    return null;
  }

  try {
    const url = new URL(raw, VALIDATION_ORIGIN);
    if (
      url.origin !== VALIDATION_ORIGIN ||
      url.pathname.startsWith("//") ||
      /%2f|%5c/i.test(url.pathname) ||
      /^\/(?:login|onboarding|auth|api)(?:\/|$)/.test(url.pathname)
    ) {
      return null;
    }
    return url.pathname + url.search + url.hash;
  } catch {
    return null;
  }
}

export function authStepPath(
  step: "/login" | "/onboarding",
  next: string | null,
  error?: string
): string {
  const params = new URLSearchParams();
  const target = internalReturnPath(next);
  if (target) params.set("next", target);
  if (error) params.set("error", error);
  return params.size ? `${step}?${params}` : step;
}
