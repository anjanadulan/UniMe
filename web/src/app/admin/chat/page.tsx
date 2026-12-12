import { and, count, desc, eq, ilike, isNotNull, isNull, or } from "drizzle-orm";
import Link from "next/link";
import { AdminHeading, AdminTable, Badge, Pager } from "@/components/admin/AdminData";
import { AdminDialog, AdminForm } from "@/components/admin/AdminForm";
import { getDb } from "@/db";
import { chatMessages, chatRooms, user, userProfiles, type ChatRoom } from "@/db/schema";
import { PAGE_SIZE } from "@/lib/admin/queries";
import { pageNumber, searchPattern, searchText, uuid } from "@/lib/admin/validators";
import { requireAdminContext } from "@/lib/auth/admin";
import { DEFAULT_CHAT_ROOM_SLUG } from "@/lib/validators/chat";
import { manageRoom, moderateMessage } from "./actions";
import { placeholders } from "@/lib/placeholders";

const path = "/admin/chat";
const time = new Intl.DateTimeFormat("en-LK", { timeZone: "Asia/Colombo", dateStyle: "medium", timeStyle: "short" });

export default async function ChatPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdminContext(path);
  const params = await searchParams;
  const messages = params.tab === "messages";
  const db = getDb();
  const rooms = await db.select({ room: chatRooms, total: count(chatMessages.id) }).from(chatRooms)
    .leftJoin(chatMessages, eq(chatMessages.roomId, chatRooms.id)).groupBy(chatRooms.id)
    .orderBy(desc(chatRooms.isActive), chatRooms.name);
  return (
    <>
      <AdminHeading title="Campus Chat" description="Manage chat rooms and review messages across campus.">
        <AdminDialog label="Create room" title="Create a chat room" drawer><RoomForm /></AdminDialog>
      </AdminHeading>
      <nav className="admin-segments" aria-label="Campus Chat views">
        <Link className="admin-button" aria-current={!messages ? "page" : undefined} href={path}>Rooms</Link>
        <Link className="admin-button" aria-current={messages ? "page" : undefined} href={path + "?tab=messages"}>Message moderation</Link>
      </nav>
      {messages ? <Messages rooms={rooms.map((row) => row.room)} params={params} /> : (
        <section className="admin-panel">
          <AdminTable headers={["Room", "Description", "Messages", "Status", "Actions"]} empty={!rooms.length ? "No chat rooms yet." : undefined}>
            {rooms.map(({ room, total }) => <tr key={room.id}>
              <td><b>{room.name}</b><small>#{room.slug}</small></td>
              <td>{room.description ?? "—"}</td>
              <td data-align="end"><Link href={`${path}?tab=messages&room=${room.id}`}>{total}</Link></td>
              <td><Badge value={room.isActive ? "active" : "archived"} /></td>
              <td><div className="admin-actions">
                <AdminDialog label="Edit" title={room.name} drawer><RoomForm room={room} /></AdminDialog>
                {room.slug !== DEFAULT_CHAT_ROOM_SLUG && <RoomConfirmation room={room} operation={room.isActive ? "archive" : "restore"} />}
                {room.slug !== DEFAULT_CHAT_ROOM_SLUG && !room.isActive && !total && <RoomConfirmation room={room} operation="delete" />}
              </div></td>
            </tr>)}
          </AdminTable>
        </section>
      )}
    </>
  );
}

function RoomForm({ room }: { room?: ChatRoom }) {
  return (
    <AdminForm action={manageRoom} submit={room ? "Save room" : "Create room"}>
      <input type="hidden" name="operation" value={room ? "edit" : "create"} />
      {room && <input type="hidden" name="id" value={room.id} />}
      <label>Name<input name="name" placeholder={placeholders.roomName} required minLength={2} maxLength={40} defaultValue={room?.name} /></label>
      {!room && <label>Slug (optional)<input name="slug" placeholder={placeholders.roomSlug} maxLength={40} /></label>}
      <label>Description<textarea name="description" placeholder={placeholders.roomDescription} maxLength={160} defaultValue={room?.description ?? ""} /></label>
    </AdminForm>
  );
}

function RoomConfirmation({ room, operation }: { room: ChatRoom; operation: "archive" | "restore" | "delete" }) {
  const label = operation[0].toUpperCase() + operation.slice(1);
  return <AdminDialog label={label} title={`${label} #${room.slug}?`}>
    <p>{operation === "delete" ? "This permanently removes an empty archived room." : operation === "archive" ? "Archived rooms stop accepting messages." : "Members can find the room and post again."}</p>
    <AdminForm action={manageRoom} submit={label} danger={operation !== "restore"}>
      <input type="hidden" name="id" value={room.id} /><input type="hidden" name="operation" value={operation} />
    </AdminForm>
  </AdminDialog>;
}

async function Messages({ rooms, params }: { rooms: ChatRoom[]; params: Record<string, string | undefined> }) {
  const query = searchText(params.q), sender = searchText(params.user);
  const room = uuid.safeParse(params.room).data;
  const status = params.status === "deleted" || params.status === "visible" ? params.status : "";
  const where = and(
    room ? eq(chatMessages.roomId, room) : undefined,
    query ? ilike(chatMessages.body, searchPattern(query)) : undefined,
    sender ? or(ilike(user.email, searchPattern(sender)), ilike(userProfiles.displayName, searchPattern(sender)), ilike(userProfiles.handle, searchPattern(sender))) : undefined,
    status === "deleted" ? isNotNull(chatMessages.deletedAt) : status === "visible" ? isNull(chatMessages.deletedAt) : undefined,
  );
  const db = getDb();
  const [{ total }] = await db.select({ total: count() }).from(chatMessages).innerJoin(user, eq(user.id, chatMessages.senderId))
    .leftJoin(userProfiles, eq(userProfiles.userId, chatMessages.senderId)).where(where);
  const page = Math.min(pageNumber.parse(params.page), Math.max(1, Math.ceil(total / PAGE_SIZE)));
  const rows = await db.select({ message: chatMessages, name: userProfiles.displayName, email: user.email, slug: chatRooms.slug })
    .from(chatMessages).innerJoin(user, eq(user.id, chatMessages.senderId)).innerJoin(chatRooms, eq(chatRooms.id, chatMessages.roomId))
    .leftJoin(userProfiles, eq(userProfiles.userId, chatMessages.senderId)).where(where)
    .orderBy(desc(chatMessages.createdAt), desc(chatMessages.id)).limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE);
  return <section className="admin-panel">
    <form className="admin-filters" action={path}>
      <input type="hidden" name="tab" value="messages" />
      <label>Room<select name="room" defaultValue={room ?? ""}><option value="">All rooms</option>
        {rooms.map((entry) => <option value={entry.id} key={entry.id}>{entry.name}</option>)}
      </select></label>
      <label>Sender<input name="user" placeholder={placeholders.userSearch} defaultValue={sender} maxLength={100} /></label>
      <label>Keyword<input name="q" placeholder={placeholders.messageSearch} defaultValue={query} maxLength={100} /></label>
      <label>Status<select name="status" defaultValue={status}><option value="">All</option><option value="visible">Visible</option><option value="deleted">Deleted</option></select></label>
      <div><button className="admin-button admin-button--primary">Filter</button></div>
    </form>
    <AdminTable headers={["Message", "Room", "Sender", "Sent", "Status", "Actions"]} empty={!rows.length ? "No messages match these filters." : undefined}>
      {rows.map(({ message, name, email, slug }) => <tr key={message.id}>
        <td style={{ whiteSpace: "pre-wrap", minWidth: "10rem" }}>{message.body}</td><td>#{slug}</td>
        <td><b>{name ?? email}</b>{name && <small>{email}</small>}</td><td>{time.format(message.createdAt)}</td>
        <td><Badge value={message.deletedAt ? "deleted" : "visible"} /></td>
        <td><AdminDialog label={message.deletedAt ? "Restore" : "Remove"} title={message.deletedAt ? "Restore this message?" : "Remove this message?"}>
          <AdminForm action={moderateMessage} submit={message.deletedAt ? "Restore message" : "Remove message"} danger={!message.deletedAt}>
            <input type="hidden" name="id" value={message.id} /><input type="hidden" name="operation" value={message.deletedAt ? "restore" : "delete"} />
            <label>Reason<textarea name="reason" placeholder={placeholders.reason} minLength={3} maxLength={240} required /></label>
          </AdminForm>
        </AdminDialog></td>
      </tr>)}
    </AdminTable>
    <Pager page={page} total={total} size={PAGE_SIZE} path={path} params={params} />
  </section>;
}
