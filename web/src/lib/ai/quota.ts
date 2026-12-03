import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

export const AI_QUOTA_COOKIE_NAME = "unime_ai_quota";
export const AI_DAILY_LIMIT = Math.max(
  5,
  Math.min(200, Number(process.env.AI_DAILY_LIMIT || 30))
);
export const AI_COOLDOWN_MS = 3000;

type QuotaPayload = {
  uid: string;
  day: string;
  used: number;
  lastTs: number;
};

// Best-effort warm-instance guard against parallel tab bursts (0 DB usage)
const memoryQuota = new Map<string, QuotaPayload>();

function getUtcDayKey(now = Date.now()): string {
  return new Date(now).toISOString().slice(0, 10);
}

function getSigningSecret(): string {
  return (
    process.env.BETTER_AUTH_SECRET ||
    process.env.VERIFICATION_HASH_SECRET ||
    process.env.GEMINI_API_KEY ||
    "unime-dev-ai-quota-secret"
  );
}

function signPayload(encoded: string): string {
  return createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");
}

function decodeCookie(raw: string | undefined, userId: string): QuotaPayload | null {
  if (!raw) return null;
  const dot = raw.indexOf(".");
  if (dot <= 0) return null;

  const encoded = raw.slice(0, dot);
  const sig = raw.slice(dot + 1);
  const expected = signPayload(encoded);

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as QuotaPayload;

    if (
      parsed.uid !== userId ||
      typeof parsed.day !== "string" ||
      typeof parsed.used !== "number" ||
      typeof parsed.lastTs !== "number"
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function encodeQuotaCookieValue(payload: QuotaPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  return `${encoded}.${signPayload(encoded)}`;
}

export function getAiQuotaStatus(request: NextRequest, userId: string): {
  day: string;
  used: number;
  limit: number;
  remaining: number;
  lastTs: number;
} {
  const today = getUtcDayKey();
  const cookieRaw = request.cookies.get(AI_QUOTA_COOKIE_NAME)?.value;
  const fromCookie = decodeCookie(cookieRaw, userId);
  const fromMem = memoryQuota.get(userId);

  const cookieUsed = fromCookie?.day === today ? fromCookie.used : 0;
  const cookieTs = fromCookie?.day === today ? fromCookie.lastTs : 0;

  const memUsed = fromMem?.day === today ? fromMem.used : 0;
  const memTs = fromMem?.day === today ? fromMem.lastTs : 0;

  const used = Math.max(cookieUsed, memUsed);
  const lastTs = Math.max(cookieTs, memTs);

  return {
    day: today,
    used,
    limit: AI_DAILY_LIMIT,
    remaining: Math.max(0, AI_DAILY_LIMIT - used),
    lastTs,
  };
}

export function consumeAiQuota(
  request: NextRequest,
  userId: string
):
  | {
      allowed: true;
      cookieValue: string;
      used: number;
      remaining: number;
      limit: number;
    }
  | {
      allowed: false;
      retryAfterSec: number;
      reason: string;
    } {
  const now = Date.now();
  const status = getAiQuotaStatus(request, userId);

  if (status.used >= status.limit) {
    return {
      allowed: false,
      retryAfterSec: 3600,
      reason: `Daily limit reached (${status.limit} AI prompts/day). Quota resets at UTC midnight.`,
    };
  }

  if (status.lastTs > 0 && now - status.lastTs < AI_COOLDOWN_MS) {
    const waitSec = Math.max(
      1,
      Math.ceil((AI_COOLDOWN_MS - (now - status.lastTs)) / 1000)
    );
    return {
      allowed: false,
      retryAfterSec: waitSec,
      reason: `Please wait ${waitSec}s before sending the next prompt.`,
    };
  }

  const nextPayload: QuotaPayload = {
    uid: userId,
    day: status.day,
    used: status.used + 1,
    lastTs: now,
  };

  memoryQuota.set(userId, nextPayload);

  return {
    allowed: true,
    cookieValue: encodeQuotaCookieValue(nextPayload),
    used: nextPayload.used,
    remaining: Math.max(0, status.limit - nextPayload.used),
    limit: status.limit,
  };
}
