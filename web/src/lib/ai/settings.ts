import { and, eq, sql } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";
import { aiSettings, aiUsageDaily, aiUserQuotas } from "@/db/schema";
import { AI_COOLDOWN_MS, AI_DAILY_LIMIT } from "./quota";

export const ALLOWED_AI_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.5-pro",
  "gemini-2.0-flash",
] as const;

export type AllowedAiModel = (typeof ALLOWED_AI_MODELS)[number];

export type AiRuntimeSettings = {
  enabled: boolean;
  smartModel: string;
  fastModel: string;
  dailyLimit: number;
  cooldownMs: number;
  disabledMessage: string | null;
};

export function getDefaultAiSettings(): AiRuntimeSettings {
  return {
    enabled: true,
    smartModel: process.env.GEMINI_CHAT_MODEL || "gemini-2.5-flash",
    fastModel: "gemini-2.5-flash-lite",
    dailyLimit: AI_DAILY_LIMIT,
    cooldownMs: AI_COOLDOWN_MS,
    disabledMessage: null,
  };
}

export function getUtcDayKey(now = Date.now()): string {
  return new Date(now).toISOString().slice(0, 10);
}

/**
 * Loads global UniMe AI settings from Neon Postgres with graceful fallback
 * if the database or migration is unavailable.
 */
export async function loadAiRuntimeSettings(): Promise<AiRuntimeSettings> {
  const defaults = getDefaultAiSettings();
  if (!isDatabaseConfigured()) return defaults;
  try {
    const [row] = await getDb()
      .select()
      .from(aiSettings)
      .where(eq(aiSettings.id, "default"))
      .limit(1);
    if (!row) return defaults;
    return {
      enabled: row.enabled,
      smartModel: row.smartModel,
      fastModel: row.fastModel,
      dailyLimit: row.dailyLimit,
      cooldownMs: row.cooldownMs,
      disabledMessage: row.disabledMessage,
    };
  } catch {
    return defaults;
  }
}

export async function loadUserEffectiveAiState(userId: string) {
  const settings = await loadAiRuntimeSettings();
  const day = getUtcDayKey();
  if (!isDatabaseConfigured()) {
    return {
      settings,
      day,
      limit: settings.dailyLimit,
      used: 0,
      remaining: settings.dailyLimit,
      lastPromptMs: 0,
      hasOverride: false,
      dbBacked: false,
    };
  }

  try {
    const db = getDb();
    const [[override], [usage]] = await Promise.all([
      db
        .select({ dailyLimit: aiUserQuotas.dailyLimit })
        .from(aiUserQuotas)
        .where(eq(aiUserQuotas.userId, userId))
        .limit(1),
      db
        .select()
        .from(aiUsageDaily)
        .where(and(eq(aiUsageDaily.day, day), eq(aiUsageDaily.userId, userId)))
        .limit(1),
    ]);

    const limit = override ? override.dailyLimit : settings.dailyLimit;
    const used = usage?.promptCount ?? 0;
    const lastPromptMs =
      usage && usage.promptCount > 0 ? usage.lastPromptAt.getTime() : 0;

    return {
      settings,
      day,
      limit,
      used,
      remaining: Math.max(0, limit - used),
      lastPromptMs,
      hasOverride: Boolean(override),
      dbBacked: true,
    };
  } catch {
    return {
      settings,
      day,
      limit: settings.dailyLimit,
      used: 0,
      remaining: settings.dailyLimit,
      lastPromptMs: 0,
      hasOverride: false,
      dbBacked: false,
    };
  }
}

/**
 * Atomically checks quota & cooldown against Neon Postgres and increments the
 * privacy-safe daily counter (zero prompt text is stored).
 */
export async function consumeDbAiQuota(
  userId: string,
  mode: "smart" | "fast"
): Promise<
  | {
      allowed: true;
      used: number;
      remaining: number;
      limit: number;
      day: string;
      settings: AiRuntimeSettings;
    }
  | {
      allowed: false;
      status: number;
      retryAfterSec?: number;
      reason: string;
    }
  | null
> {
  const state = await loadUserEffectiveAiState(userId);
  if (!state.dbBacked) return null;

  if (!state.settings.enabled) {
    return {
      allowed: false,
      status: 503,
      reason:
        state.settings.disabledMessage?.trim() ||
        "UniMe AI is temporarily paused for maintenance.",
    };
  }

  if (state.limit === 0) {
    return {
      allowed: false,
      status: 403,
      reason: "UniMe AI access is currently paused for your account.",
    };
  }

  const now = Date.now();
  if (
    state.lastPromptMs > 0 &&
    now - state.lastPromptMs < state.settings.cooldownMs
  ) {
    const waitSec = Math.max(
      1,
      Math.ceil((state.settings.cooldownMs - (now - state.lastPromptMs)) / 1000)
    );
    return {
      allowed: false,
      status: 429,
      retryAfterSec: waitSec,
      reason: `Please wait ${waitSec}s before sending the next prompt.`,
    };
  }

  if (state.used >= state.limit) {
    return {
      allowed: false,
      status: 429,
      retryAfterSec: 3600,
      reason: `Daily limit reached (${state.limit} AI prompts/day). Quota resets at UTC midnight.`,
    };
  }

  const smartInc = mode === "smart" ? 1 : 0;
  const fastInc = mode === "fast" ? 1 : 0;

  const [updated] = await getDb()
    .insert(aiUsageDaily)
    .values({
      day: state.day,
      userId,
      promptCount: 1,
      smartCount: smartInc,
      fastCount: fastInc,
      lastPromptAt: new Date(now),
    })
    .onConflictDoUpdate({
      target: [aiUsageDaily.day, aiUsageDaily.userId],
      set: {
        promptCount: sql`${aiUsageDaily.promptCount} + 1`,
        smartCount: sql`${aiUsageDaily.smartCount} + ${smartInc}`,
        fastCount: sql`${aiUsageDaily.fastCount} + ${fastInc}`,
        lastPromptAt: new Date(now),
      },
      where: sql`${aiUsageDaily.promptCount} < ${state.limit}`,
    })
    .returning({ promptCount: aiUsageDaily.promptCount });

  if (!updated) {
    return {
      allowed: false,
      status: 429,
      retryAfterSec: 3600,
      reason: `Daily limit reached (${state.limit} AI prompts/day). Quota resets at UTC midnight.`,
    };
  }

  return {
    allowed: true,
    used: updated.promptCount,
    remaining: Math.max(0, state.limit - updated.promptCount),
    limit: state.limit,
    day: state.day,
    settings: state.settings,
  };
}
