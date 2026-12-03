import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getDb, isDatabaseConfigured } from "@/db";
import { chatRooms } from "@/db/schema";
import { isAdminRole } from "@/lib/auth/admin";
import { getAuth, isAuthConfigured } from "@/lib/auth/auth";
import { ensureUserProfileAndAutoVerify } from "@/lib/auth/verification";
import { DEFAULT_CHAT_ROOM_SLUG } from "@/lib/validators/chat";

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
