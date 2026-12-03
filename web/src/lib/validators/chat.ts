import { z } from "zod";
import {
  containsBlockedWords,
  isEnglishAndEmojiOnly,
  normalizeChatInput,
  validateAndPrepareChatMessage,
} from "@/lib/chat/moderation";

export const DEFAULT_CHAT_ROOM_SLUG = "general";

export const ROOM_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function slugifyRoomName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

export const createChatRoomInputSchema = z.object({
  name: z
    .string()
    .transform((v) => normalizeChatInput(v).replace(/\s+/g, " "))
    .refine((v) => v.length >= 2 && v.length <= 40, {
      message: "Room name must be 2 to 40 characters.",
    })
    .refine((v) => isEnglishAndEmojiOnly(v), {
      message: "Room name must use English characters and emojis only.",
    })
    .refine((v) => !containsBlockedWords(v), {
      message: "Room name contains blocked language.",
    }),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined))
    .refine((v) => !v || (v.length >= 2 && v.length <= 40 && ROOM_SLUG_RE.test(v)), {
      message: "Room slug must be 2-40 lowercase letters, numbers, or hyphens.",
    }),
  description: z
    .string()
    .optional()
    .transform((v) => {
      if (!v) return null;
      const cleaned = normalizeChatInput(v).replace(/\s+/g, " ");
      return cleaned.length > 0 ? cleaned : null;
    })
    .refine((v) => !v || v.length <= 160, {
      message: "Description must be 160 characters or fewer.",
    })
    .refine((v) => !v || isEnglishAndEmojiOnly(v), {
      message: "Description must use English characters and emojis only.",
    })
    .refine((v) => !v || !containsBlockedWords(v), {
      message: "Description contains blocked language.",
    }),
});

export const sendMessageInputSchema = z.object({
  room: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .regex(/^[a-z0-9_-]+$/)
    .default(DEFAULT_CHAT_ROOM_SLUG),
  body: z.string().superRefine((val, ctx) => {
    const result = validateAndPrepareChatMessage(val);
    if (!result.ok) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: result.error,
      });
    }
  }),
  replyToId: z.string().uuid().nullable().optional(),
});

export const listMessagesQuerySchema = z.object({
  room: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .regex(/^[a-z0-9_-]+$/)
    .default(DEFAULT_CHAT_ROOM_SLUG),
  after: z.string().trim().min(1).max(120).optional(),
  before: z.string().trim().min(1).max(120).optional(),
  deletedAfter: z.string().datetime({ offset: true }).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export type CreateChatRoomInput = z.infer<typeof createChatRoomInputSchema>;
export type SendMessageInput = z.infer<typeof sendMessageInputSchema>;
export type ListMessagesQuery = z.infer<typeof listMessagesQuerySchema>;
