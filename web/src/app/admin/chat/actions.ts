"use server";

import { eq } from "drizzle-orm";
import { z } from "zod";
import { chatMessages, chatRooms } from "@/db/schema";
import { createRoom, updateRoom } from "@/lib/admin/chat";
import { parseAdminForm, recordEvent, rejectAdminChange, runAdminMutation, type AdminResult } from "@/lib/admin/mutations";
import { reason, uuid } from "@/lib/admin/validators";
import { createChatRoomInputSchema } from "@/lib/validators/chat";

const path = "/admin/chat";
const schema = z.discriminatedUnion("operation", [
  createChatRoomInputSchema.extend({ operation: z.literal("create") }),
  createChatRoomInputSchema.omit({ slug: true }).extend({ operation: z.literal("edit"), id: uuid }),
  z.object({ operation: z.enum(["archive", "restore", "delete"]), id: uuid }),
]);

export async function manageRoom(_state: AdminResult | null, form: FormData) {
  return runAdminMutation(path, async (tx, actor) => {
    const input = parseAdminForm(schema, form);
    if (input.operation === "create") return createRoom(tx, actor, input);
    if (input.operation === "edit") return updateRoom(tx, actor, { id: input.id }, { info: input });
    return updateRoom(tx, actor, { id: input.id }, input.operation === "delete" ? { remove: true } : { active: input.operation === "restore" });
  }, ["/chat"]);
}

const messageSchema = z.object({ id: uuid, operation: z.enum(["delete", "restore"]), reason });

export async function moderateMessage(_state: AdminResult | null, form: FormData) {
  return runAdminMutation(path, async (tx, actor) => {
    const input = parseAdminForm(messageSchema, form);
    const [row] = await tx.select({ message: chatMessages, slug: chatRooms.slug }).from(chatMessages)
      .innerJoin(chatRooms, eq(chatMessages.roomId, chatRooms.id)).where(eq(chatMessages.id, input.id))
      .for("update", { of: chatMessages });
    if (!row) rejectAdminChange("This message no longer exists.");
    const remove = input.operation === "delete";
    if (Boolean(row.message.deletedAt) === remove) rejectAdminChange("The message state has already changed.");
    await tx.update(chatMessages).set({ deletedAt: remove ? new Date() : null, deletedBy: remove ? actor : null }).where(eq(chatMessages.id, input.id));
    await recordEvent(tx, actor, remove ? "chat_message_deleted" : "chat_message_restored",
      `#${row.slug}, message ${input.id}. ${input.reason}`, row.message.senderId);
    return remove ? "Message removed." : "Message restored.";
  }, ["/chat"]);
}
