import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getDb, isDatabaseConfigured } from "@/db";
import { chatRooms } from "@/db/schema";
import { getAdminContext, isAdminRole } from "@/lib/auth/admin";
import { updateRoom } from "@/lib/admin/chat";
import { runAdminMutation } from "@/lib/admin/mutations";
import { z } from "zod";
import { getAuth, isAuthConfigured } from "@/lib/auth/auth";
import { ensureUserProfileAndAutoVerify } from "@/lib/auth/verification";
import { createChatRoomInputSchema, DEFAULT_CHAT_ROOM_SLUG, ROOM_SLUG_RE } from "@/lib/validators/chat";

const roomPatch = z.union([
  createChatRoomInputSchema.omit({ slug: true }).extend({ isActive: z.boolean().optional() }),
  z.object({ isActive: z.boolean() }).strict(),
]);

export async function PATCH(request: NextRequest, context: RouteContext) {
  const requestHost = request.headers.get("host") ?? request.nextUrl.host;
  if (request.headers.get("origin") !== `${request.nextUrl.protocol}//${requestHost}`) {
    return NextResponse.json({ ok: false, error: "Forbidden origin." }, { status: 403 });
  }
  if (!(await getAdminContext(request.headers))) {
    return NextResponse.json({ ok: false, error: "Forbidden." }, { status: 403 });
  }
  const { slug } = await context.params;
  const payload = roomPatch.safeParse(await request.json().catch(() => null));
  if (!ROOM_SLUG_RE.test(slug) || slug.length > 40 || !payload.success) {
    return NextResponse.json({ ok: false, error: "Invalid room update." }, { status: 400 });
  }
  const data = payload.data;
  const result = await runAdminMutation("/admin/chat", (tx, actor) => updateRoom(tx, actor, { slug }, {
    info: "name" in data ? data : undefined, active: data.isActive,
  }), ["/chat"]);
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ slug: string }>;
};

/**
 * DELETE /api/chat/rooms/[slug]
 * Admin-only soft archive of a chat room (default "general" room cannot be archived).
 */
export async function DELETE(request: NextRequest, context: RouteContext) {
  if (!isAuthConfigured() || !isDatabaseConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Chat service is not configured yet." },
      { status: 503 }
    );
  }

  const session = await getAuth().api.getSession({
    headers: request.headers,
  });

  if (!session?.user) {
    return NextResponse.json(
      { ok: false, error: "Sign in required." },
      { status: 401 }
    );
  }

  const { profile } = await ensureUserProfileAndAutoVerify(session.user);
  if (
    profile.accountStatus !== "active" ||
    !isAdminRole(profile.role)
  ) {
    return NextResponse.json(
      { ok: false, error: "Only admins can archive chat rooms." },
      { status: 403 }
    );
  }

  const { slug } = await context.params;
  if (slug === DEFAULT_CHAT_ROOM_SLUG) {
    return NextResponse.json(
      { ok: false, error: "The default Campus Lounge room cannot be archived." },
      { status: 400 }
    );
  }

  const db = getDb();
  const updated = await db
    .update(chatRooms)
    .set({ isActive: false })
    .where(and(eq(chatRooms.slug, slug), eq(chatRooms.isActive, true)))
    .returning({ slug: chatRooms.slug });

  if (!updated[0]) {
    return NextResponse.json(
      { ok: false, error: "Chat room not found." },
      { status: 404 }
    );
  }

  return NextResponse.json({
    ok: true,
    archivedSlug: slug,
  });
}
