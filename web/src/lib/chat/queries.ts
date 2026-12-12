import { and, desc, eq, gt, gte, isNotNull, lt, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Database } from "@/db";
import {
  chatMessages,
  chatRooms,
  universities,
  userProfiles,
  type ChatRoom,
} from "@/db/schema";
import { DEFAULT_CHAT_ROOM_SLUG } from "@/lib/validators/chat";

export const CHAT_RATE_LIMIT_WINDOW_SEC = 10;
export const CHAT_RATE_LIMIT_MAX_MSGS = 5;
export const CHAT_DUPLICATE_WINDOW_SEC = 3;
export const CHAT_ROOM_MAX_MESSAGES = Number(
  process.env.CHAT_ROOM_MAX_MESSAGES || 500
);
export const CHAT_MESSAGE_MAX_AGE_DAYS = Number(
  process.env.CHAT_MESSAGE_MAX_AGE_DAYS || 14
);

export type ChatAuthorDTO = {
  userId: string;
  handle: string | null;
  displayName: string;
  avatarUrl: string | null;
  avatarSeed: string;
  verificationStatus: "unverified" | "pending" | "verified";
  role: "student" | "moderator" | "admin";
  universityShortName: string | null;
};

export type ChatReplyPreviewDTO = {
  id: string;
  senderDisplayName: string;
  senderHandle: string | null;
  bodySnippet: string;
  deleted: boolean;
};

export type ChatMessageDTO = {
  id: string;
  roomId: string;
  body: string;
  deleted: boolean;
  createdAt: string;
  author: ChatAuthorDTO;
  replyTo: ChatReplyPreviewDTO | null;
};

export type ChatCursor = {
  createdAt: Date;
  id: string;
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function encodeChatCursor(createdAt: Date | string, id: string): string {
  const iso = createdAt instanceof Date ? createdAt.toISOString() : createdAt;
  return `${iso}_${id}`;
}

export function decodeChatCursor(raw: string | undefined): ChatCursor | null {
  if (!raw) return null;
  const sep = raw.lastIndexOf("_");
  if (sep <= 0) return null;

  const iso = raw.slice(0, sep);
  const id = raw.slice(sep + 1);
  if (!UUID_RE.test(id)) return null;

  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;

  return { createdAt: date, id };
}

export type ChatRoomDTO = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  createdAt: string;
};

export function toChatRoomDTO(room: ChatRoom): ChatRoomDTO {
  return {
    id: room.id,
    slug: room.slug,
    name: room.name,
    description: room.description,
    createdAt: room.createdAt.toISOString(),
  };
}

export async function listActiveRooms(db: Database): Promise<ChatRoomDTO[]> {
  await getOrCreateActiveRoom(db, DEFAULT_CHAT_ROOM_SLUG);

  const rows = await db
    .select()
    .from(chatRooms)
    .where(eq(chatRooms.isActive, true))
    .orderBy(
      sql`CASE WHEN ${chatRooms.slug} = ${DEFAULT_CHAT_ROOM_SLUG} THEN 0 ELSE 1 END`,
      chatRooms.createdAt
    );

  return rows.map(toChatRoomDTO);
}

export async function getOrCreateActiveRoom(
  db: Database,
  slug: string = DEFAULT_CHAT_ROOM_SLUG
): Promise<ChatRoom | null> {
  const existing = await db
    .select()
    .from(chatRooms)
    .where(and(eq(chatRooms.slug, slug), eq(chatRooms.isActive, true)))
    .limit(1);

  if (existing[0]) return existing[0];

  if (slug === DEFAULT_CHAT_ROOM_SLUG) {
    await db
      .insert(chatRooms)
      .values({
        slug: DEFAULT_CHAT_ROOM_SLUG,
        name: "Campus Lounge",
        description:
          "All-in student group chat across Sri Lankan universities. English & emojis only.",
        isActive: true,
      })
      .onConflictDoNothing({ target: chatRooms.slug });

    const created = await db
      .select()
      .from(chatRooms)
      .where(and(eq(chatRooms.slug, slug), eq(chatRooms.isActive, true)))
      .limit(1);

    return created[0] ?? null;
  }

  return null;
}

function truncateSnippet(text: string, maxLen = 110): string {
  const singleLine = text.replace(/\s+/g, " ").trim();
  if (singleLine.length <= maxLen) return singleLine;
  return `${singleLine.slice(0, maxLen - 1)}…`;
}

function mapHydratedRow(row: {
  id: string;
  roomId: string;
  senderId: string;
  body: string;
  deletedAt: Date | null;
  createdAt: Date;
  authorHandle: string | null;
  authorDisplayName: string | null;
  authorAvatarUrl: string | null;
  authorAvatarSeed: string | null;
  authorVerificationStatus: "unverified" | "pending" | "verified" | null;
  authorRole: "student" | "moderator" | "admin" | null;
  authorUniShortName: string | null;
  authorCustomUni: string | null;
  replyId: string | null;
  replyBody: string | null;
  replyDeletedAt: Date | null;
  replyAuthorDisplayName: string | null;
  replyAuthorHandle: string | null;
}): ChatMessageDTO {
  const isDeleted = row.deletedAt !== null;
  const uniLabel =
    row.authorUniShortName ??
    (row.authorCustomUni ? row.authorCustomUni.slice(0, 18) : null);

  return {
    id: row.id,
    roomId: row.roomId,
    body: isDeleted ? "" : row.body,
    deleted: isDeleted,
    createdAt: row.createdAt.toISOString(),
    author: {
      userId: row.senderId,
      handle: row.authorHandle,
      displayName: row.authorDisplayName ?? "UniMe Student",
      avatarUrl: row.authorAvatarUrl,
      avatarSeed: row.authorAvatarSeed ?? row.senderId,
      verificationStatus: row.authorVerificationStatus ?? "unverified",
      role: row.authorRole ?? "student",
      universityShortName: uniLabel,
    },
    replyTo: row.replyId
      ? {
          id: row.replyId,
          senderDisplayName: row.replyAuthorDisplayName ?? "UniMe Student",
          senderHandle: row.replyAuthorHandle,
          bodySnippet: row.replyDeletedAt
            ? "Message deleted"
            : truncateSnippet(row.replyBody ?? ""),
          deleted: row.replyDeletedAt !== null,
        }
      : null,
  };
}

function buildHydratedSelect(db: Database) {
  const replyMessage = alias(chatMessages, "reply_msg");
  const replyProfile = alias(userProfiles, "reply_profile");

  return db
    .select({
      id: chatMessages.id,
      roomId: chatMessages.roomId,
      senderId: chatMessages.senderId,
      body: chatMessages.body,
      deletedAt: chatMessages.deletedAt,
      createdAt: chatMessages.createdAt,
      authorHandle: userProfiles.handle,
      authorDisplayName: userProfiles.displayName,
      authorAvatarUrl: userProfiles.avatarUrl,
      authorAvatarSeed: userProfiles.avatarSeed,
      authorVerificationStatus: userProfiles.verificationStatus,
      authorRole: userProfiles.role,
      authorUniShortName: universities.shortName,
      authorCustomUni: userProfiles.customUniversityName,
      replyId: replyMessage.id,
      replyBody: replyMessage.body,
      replyDeletedAt: replyMessage.deletedAt,
      replyAuthorDisplayName: replyProfile.displayName,
      replyAuthorHandle: replyProfile.handle,
    })
    .from(chatMessages)
    .leftJoin(userProfiles, eq(chatMessages.senderId, userProfiles.userId))
    .leftJoin(universities, eq(userProfiles.universityId, universities.id))
    .leftJoin(replyMessage, eq(chatMessages.replyToId, replyMessage.id))
    .leftJoin(replyProfile, eq(replyMessage.senderId, replyProfile.userId));
}

export async function listRoomMessages(
  db: Database,
  params: {
    roomId: string;
    after?: ChatCursor | null;
    before?: ChatCursor | null;
    deletedAfter?: Date | null;
    limit?: number;
  }
): Promise<{
  messages: ChatMessageDTO[];
  hasMoreOlder: boolean;
  nextBeforeCursor: string | null;
  latestCursor: string | null;
  deletedIds: string[];
}> {
  const limit = Math.min(Math.max(params.limit ?? 50, 1), 100);

  // Empty rooms have a snapshot time but no message cursor yet. Start at
  // their oldest row so even a full first page cannot skip intervening sends.
  const deletedCutoff = params.deletedAfter ?? params.after?.createdAt;
  if (!params.before && deletedCutoff) {
    const afterCond = params.after
      ? or(
          gt(chatMessages.createdAt, params.after.createdAt),
          and(
            eq(chatMessages.createdAt, params.after.createdAt),
            gt(chatMessages.id, params.after.id)
          )
        )
      : undefined;

    const [rows, deletedRows] = await Promise.all([
      buildHydratedSelect(db)
        .where(and(eq(chatMessages.roomId, params.roomId), afterCond))
        .orderBy(chatMessages.createdAt, chatMessages.id)
        .limit(limit),
      db
        .select({ id: chatMessages.id })
        .from(chatMessages)
        .where(
          and(
            eq(chatMessages.roomId, params.roomId),
            isNotNull(chatMessages.deletedAt),
            // Inclusive for deletes in the snapshot's own millisecond.
            // Return every ID before acknowledging the new time watermark.
            gte(chatMessages.deletedAt, deletedCutoff)
          )
        ),
    ]);

    const messages = rows.map(mapHydratedRow);
    const last = messages[messages.length - 1];

    return {
      messages,
      hasMoreOlder: false,
      nextBeforeCursor: null,
      latestCursor: last ? encodeChatCursor(last.createdAt, last.id) : null,
      deletedIds: deletedRows.map((r) => r.id),
    };
  }

  // Initial or "load older" mode: newest first, then reversed to chronological
  const conditions = [eq(chatMessages.roomId, params.roomId)];
  if (params.before) {
    conditions.push(
      or(
        lt(chatMessages.createdAt, params.before.createdAt),
        and(
          eq(chatMessages.createdAt, params.before.createdAt),
          lt(chatMessages.id, params.before.id)
        )
      )!
    );
  }

  const rows = await buildHydratedSelect(db)
    .where(and(...conditions))
    .orderBy(desc(chatMessages.createdAt), desc(chatMessages.id))
    .limit(limit + 1);

  const hasMoreOlder = rows.length > limit;
  const pageRows = hasMoreOlder ? rows.slice(0, limit) : rows;
  const chronological = pageRows.reverse().map(mapHydratedRow);

  const first = chronological[0];
  const last = chronological[chronological.length - 1];

  return {
    messages: chronological,
    hasMoreOlder,
    nextBeforeCursor:
      hasMoreOlder && first ? encodeChatCursor(first.createdAt, first.id) : null,
    latestCursor: last ? encodeChatCursor(last.createdAt, last.id) : null,
    deletedIds: [],
  };
}

export async function getHydratedMessageById(
  db: Database,
  messageId: string
): Promise<ChatMessageDTO | null> {
  const rows = await buildHydratedSelect(db)
    .where(eq(chatMessages.id, messageId))
    .limit(1);

  return rows[0] ? mapHydratedRow(rows[0]) : null;
}

export async function checkSendRateLimit(
  db: Database,
  userId: string,
  body: string
): Promise<{ allowed: true } | { allowed: false; retryAfterSec: number; reason: string }> {
  const windowStart = new Date(Date.now() - CHAT_RATE_LIMIT_WINDOW_SEC * 1000);
  const dupStart = new Date(Date.now() - CHAT_DUPLICATE_WINDOW_SEC * 1000);

  const recentRows = await db
    .select({
      body: chatMessages.body,
      createdAt: chatMessages.createdAt,
    })
    .from(chatMessages)
    .where(
      and(
        eq(chatMessages.senderId, userId),
        gt(chatMessages.createdAt, windowStart)
      )
    )
    .orderBy(desc(chatMessages.createdAt))
    .limit(CHAT_RATE_LIMIT_MAX_MSGS);

  if (recentRows.length >= CHAT_RATE_LIMIT_MAX_MSGS) {
    const oldestInWindow = recentRows[recentRows.length - 1];
    const elapsedSec = Math.floor(
      (Date.now() - oldestInWindow.createdAt.getTime()) / 1000
    );
    const retryAfterSec = Math.max(1, CHAT_RATE_LIMIT_WINDOW_SEC - elapsedSec);
    return {
      allowed: false,
      retryAfterSec,
      reason: `Slow down — max ${CHAT_RATE_LIMIT_MAX_MSGS} messages every ${CHAT_RATE_LIMIT_WINDOW_SEC}s.`,
    };
  }

  const recentDuplicate = recentRows.find(
    (row) => row.createdAt >= dupStart && row.body === body
  );
  if (recentDuplicate) {
    return {
      allowed: false,
      retryAfterSec: CHAT_DUPLICATE_WINDOW_SEC,
      reason: "Avoid sending the exact same message twice in a row.",
    };
  }

  return { allowed: true };
}

export async function countRoomMessages(
  db: Database,
  roomId: string
): Promise<number> {
  const rows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(chatMessages)
    .where(eq(chatMessages.roomId, roomId));
  return rows[0]?.count ?? 0;
}

/**
 * Rolling retention: keeps Neon storage flat by removing messages in a room
 * older than CHAT_MESSAGE_MAX_AGE_DAYS or beyond the newest CHAT_ROOM_MAX_MESSAGES.
 */
export async function pruneRoomMessages(
  db: Database,
  roomId: string
): Promise<void> {
  const maxMsgs = Math.max(50, Math.min(5000, CHAT_ROOM_MAX_MESSAGES || 500));
  const maxDays = Math.max(1, Math.min(365, CHAT_MESSAGE_MAX_AGE_DAYS || 14));
  const cutoff = new Date(Date.now() - maxDays * 24 * 60 * 60 * 1000);

  await db.execute(sql`
    DELETE FROM public.chat_messages
    WHERE room_id = ${roomId}::uuid
      AND (
        created_at < ${cutoff}
        OR id IN (
          SELECT id
          FROM public.chat_messages
          WHERE room_id = ${roomId}::uuid
          ORDER BY created_at DESC, id DESC
          OFFSET ${maxMsgs}
        )
      )
  `);
}
