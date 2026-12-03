import { eq } from "drizzle-orm";
import { chatMessages, chatRooms } from "@/db/schema";
import { DEFAULT_CHAT_ROOM_SLUG, ROOM_SLUG_RE, slugifyRoomName, type CreateChatRoomInput } from "@/lib/validators/chat";
import { recordEvent, rejectAdminChange, type AdminTransaction } from "./mutations";

type RoomInfo = Pick<CreateChatRoomInput, "name" | "description">;

export async function createRoom(tx: AdminTransaction, actor: string, input: CreateChatRoomInput) {
  const slug = input.slug ?? slugifyRoomName(input.name);
  if (slug.length < 2 || !ROOM_SLUG_RE.test(slug)) rejectAdminChange("Provide a unique slug using letters, numbers, or hyphens.");
  await tx.insert(chatRooms).values({ slug, name: input.name, description: input.description ?? null });
  await recordEvent(tx, actor, "chat_room_created", `${input.name} (${slug})`);
  return "Room created.";
}

export async function updateRoom(
  tx: AdminTransaction, actor: string, key: { id: string } | { slug: string },
  change: { info?: RoomInfo; active?: boolean; remove?: boolean },
) {
  const [room] = await tx.select().from(chatRooms).where("id" in key ? eq(chatRooms.id, key.id) : eq(chatRooms.slug, key.slug)).for("update");
  if (!room) rejectAdminChange("Chat room not found.");
  if (room.slug === DEFAULT_CHAT_ROOM_SLUG && (change.remove || change.active === false)) rejectAdminChange("The default room cannot be archived or deleted.");
  const label = `${room.name} (${room.slug})`;
  if (change.remove) {
    const [message] = await tx.select({ id: chatMessages.id }).from(chatMessages).where(eq(chatMessages.roomId, room.id)).limit(1);
    if (room.isActive || message) rejectAdminChange("Only archived rooms with no messages can be deleted.");
    await tx.delete(chatRooms).where(eq(chatRooms.id, room.id));
    await recordEvent(tx, actor, "chat_room_deleted", label);
    return "Empty room deleted.";
  }
  await tx.update(chatRooms).set({
    ...(change.info && { name: change.info.name, description: change.info.description ?? null }),
    ...(change.active !== undefined && { isActive: change.active }),
  }).where(eq(chatRooms.id, room.id));
  await recordEvent(tx, actor, change.active === undefined ? "chat_room_edited" : change.active ? "chat_room_restored" : "chat_room_archived", label);
  return change.active === undefined ? "Room updated." : change.active ? "Room restored." : "Room archived.";
}
