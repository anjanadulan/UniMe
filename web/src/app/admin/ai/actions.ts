"use server";

import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { aiSettings, aiUsageDaily, aiUserQuotas } from "@/db/schema";
import {
  lockTarget,
  parseAdminForm,
  recordEvent,
  rejectAdminChange,
  runAdminMutation,
  type AdminResult,
} from "@/lib/admin/mutations";
import { reason, userId } from "@/lib/admin/validators";
import { ALLOWED_AI_MODELS, getUtcDayKey } from "@/lib/ai/settings";

const settingsSchema = z.object({
  enabled: z.literal("on").optional(),
  smartModel: z.enum(ALLOWED_AI_MODELS),
  fastModel: z.enum(ALLOWED_AI_MODELS),
  dailyLimit: z.coerce.number().int().min(5).max(500),
  cooldownSec: z.coerce.number().int().min(1).max(30),
  disabledMessage: z.string().trim().max(240).optional().default(""),
});

const quotaSchema = z.discriminatedUnion("operation", [
  z.object({
    operation: z.literal("set"),
    userId,
    dailyLimit: z.coerce.number().int().min(0).max(500),
    note: reason,
  }),
  z.object({
    operation: z.literal("remove"),
    userId,
  }),
  z.object({
    operation: z.literal("resetToday"),
    userId,
  }),
]);

export async function updateAiSettings(
  _state: AdminResult | null,
  form: FormData
) {
  return runAdminMutation(
    "/admin/ai",
    async (tx, actor) => {
      const input = parseAdminForm(settingsSchema, form);
      const enabled = Boolean(input.enabled);
      const cooldownMs = input.cooldownSec * 1000;
      const disabledMessage = input.disabledMessage || null;
      const now = new Date();

      await tx
        .insert(aiSettings)
        .values({
          id: "default",
          enabled,
          smartModel: input.smartModel,
          fastModel: input.fastModel,
          dailyLimit: input.dailyLimit,
          cooldownMs,
          disabledMessage,
          updatedBy: actor,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: aiSettings.id,
          set: {
            enabled,
            smartModel: input.smartModel,
            fastModel: input.fastModel,
            dailyLimit: input.dailyLimit,
            cooldownMs,
            disabledMessage,
            updatedBy: actor,
            updatedAt: now,
          },
        });

      await recordEvent(
        tx,
        actor,
        "ai_settings_updated",
        `${enabled ? "Enabled" : "Paused"} · ${input.dailyLimit}/day · ${input.cooldownSec}s cooldown · ${input.smartModel} / ${input.fastModel}`
      );
      return "UniMe AI settings saved.";
    },
    ["/ai"]
  );
}

export async function manageAiQuota(
  _state: AdminResult | null,
  form: FormData
) {
  return runAdminMutation(
    "/admin/ai",
    async (tx, actor) => {
      const input = parseAdminForm(quotaSchema, form);
      const profile = await lockTarget(tx, input.userId);
      if (profile.accountStatus === "deleted") {
        rejectAdminChange("This account has been deleted.");
      }

      if (input.operation === "set") {
        const now = new Date();
        await tx
          .insert(aiUserQuotas)
          .values({
            userId: input.userId,
            dailyLimit: input.dailyLimit,
            note: input.note,
            updatedBy: actor,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: aiUserQuotas.userId,
            set: {
              dailyLimit: input.dailyLimit,
              note: input.note,
              updatedBy: actor,
              updatedAt: now,
            },
          });

        await recordEvent(
          tx,
          actor,
          "ai_quota_override_set",
          `Daily limit set to ${input.dailyLimit}. ${input.note}`,
          input.userId
        );
        return `Custom limit (${input.dailyLimit}/day) saved for ${profile.displayName}.`;
      }

      if (input.operation === "remove") {
        const deleted = await tx
          .delete(aiUserQuotas)
          .where(eq(aiUserQuotas.userId, input.userId))
          .returning({ userId: aiUserQuotas.userId });
        if (!deleted.length) {
          rejectAdminChange("No custom quota override exists for this user.");
        }
        await recordEvent(
          tx,
          actor,
          "ai_quota_override_removed",
          "Reverted to global UniMe AI daily limit.",
          input.userId
        );
        return `Override removed for ${profile.displayName}.`;
      }

      const today = getUtcDayKey();
      await tx
        .delete(aiUsageDaily)
        .where(
          and(
            eq(aiUsageDaily.day, today),
            eq(aiUsageDaily.userId, input.userId)
          )
        );
      await recordEvent(
        tx,
        actor,
        "ai_quota_reset",
        `Reset today's (${today} UTC) prompt counter.`,
        input.userId
      );
      return `Today's AI prompt counter reset for ${profile.displayName}.`;
    },
    ["/ai"]
  );
}
