import type { ChatMessageDTO, ChatRoomDTO } from "./queries";

type Snapshot = {
  messages: ChatMessageDTO[];
  latestCursor: string | null;
  serverTime: string;
};

type RoomPage = Snapshot & {
  ok: true;
  room: Pick<ChatRoomDTO, "id" | "slug">;
  deletedIds: string[];
  hasMoreOlder: boolean;
  nextBeforeCursor: string | null;
};

// A fresh identity for every room load, including retries and A -> B -> A.
export function createRoomFeed(room: ChatRoomDTO, initial?: Snapshot) {
  return {
    room,
    messages: initial?.messages ?? [],
    deletedIds: new Set(initial?.messages.filter((m) => m.deleted).map((m) => m.id)),
    polling: false,
    cursors: initial
      ? { after: initial.latestCursor, deletedAfter: initial.serverTime }
      : null,
  };
}

type RoomFeed = ReturnType<typeof createRoomFeed>;

export function pollQuery(feed: RoomFeed): URLSearchParams | null {
  if (!feed.cursors || feed.polling) return null;
  const query = new URLSearchParams({
    room: feed.room.slug,
    deletedAfter: feed.cursors.deletedAfter,
  });
  if (feed.cursors.after) query.set("after", feed.cursors.after);
  return query;
}

export function isRoomPage(data: unknown, room: ChatRoomDTO): data is RoomPage {
  const page = data as Partial<RoomPage> | null;
  return (
    page?.ok === true &&
    page.room?.id === room.id &&
    page.room.slug === room.slug &&
    Array.isArray(page.messages) &&
    page.messages.every((m) =>
      m?.roomId === room.id && m.id && m.author && typeof m.createdAt === "string"
    ) &&
    Array.isArray(page.deletedIds) &&
    page.deletedIds.every((id) => typeof id === "string") &&
    typeof page.hasMoreOlder === "boolean" &&
    (page.nextBeforeCursor === null || typeof page.nextBeforeCursor === "string") &&
    typeof page.serverTime === "string" &&
    Number.isFinite(Date.parse(page.serverTime)) &&
    (page.messages.length === 0
      ? page.latestCursor === null
      : typeof page.latestCursor === "string" && page.latestCursor.length > 0)
  );
}

// Local sends, history and deletes can update the view, not the poll position.
export function mergeIntoFeed(
  feed: RoomFeed,
  incoming: ChatMessageDTO[],
  deletedIds: string[]
): ChatMessageDTO[] {
  if (!incoming.length && !deletedIds.length) return [];
  const byId = new Map(feed.messages.map((m) => [m.id, m]));
  const added: ChatMessageDTO[] = [];
  for (const msg of incoming) {
    if (msg.roomId !== feed.room.id) continue;
    if (!byId.has(msg.id)) added.push(msg);
    if (msg.deleted) feed.deletedIds.add(msg.id);
    byId.set(msg.id, msg);
  }

  // A delayed POST or history page must not undo a deletion we already saw.
  for (const id of deletedIds) feed.deletedIds.add(id);
  feed.messages = Array.from(byId.values(), (msg) => {
    if (feed.deletedIds.has(msg.id)) return { ...msg, deleted: true, body: "" };
    if (msg.replyTo && feed.deletedIds.has(msg.replyTo.id)) {
      return {
        ...msg,
        replyTo: { ...msg.replyTo, deleted: true, bodySnippet: "Message deleted" },
      };
    }
    return msg;
  }).sort(
    (a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id)
  );
  return added;
}

// Only a successful initial load or forward GET acknowledges either stream.
export function acceptRoomPage(feed: RoomFeed, page: RoomPage) {
  const added = mergeIntoFeed(feed, page.messages, page.deletedIds);
  feed.cursors = {
    after: page.latestCursor ?? feed.cursors?.after ?? null,
    deletedAfter: page.serverTime,
  };
  return added;
}
