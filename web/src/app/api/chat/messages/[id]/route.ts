import { and, eq, isNull } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getDb, isDatabaseConfigured } from "@/db";
import { chatMessages } from "@/db/schema";
import { getAuth, isAuthConfigured } from "@/lib/auth/auth";
import { ensureUserProfileAndAutoVerify } from "@/lib/auth/verification";
import { canAccessCampusChat } from "@/lib/chat/access";

export const dynamic = "force-dynamic";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type RouteContext = {
  params: Promise<{ id: string }>;
};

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

  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json(
      { ok: false, error: "Invalid message ID." },
      { status: 400 }
    );
  }

  const { profile } = await ensureUserProfileAndAutoVerify(session.user);
  if (
    profile.accountStatus === "suspended" ||
    profile.accountStatus === "deleted"
  ) {
    return NextResponse.json(
      { ok: false, error: "Account unavailable." },
      { status: 403 }
    );
  }

  if (!canAccessCampusChat(profile)) {
    return NextResponse.json(
      {
        ok: false,
        code: "verification_required",
        error: "Student verification is required to access Campus Chat.",
      },
      { status: 403 }
    );
  }

  const db = getDb();
  const rows = await db
    .select({
      id: chatMessages.id,
      senderId: chatMessages.senderId,
      deletedAt: chatMessages.deletedAt,
    })
    .from(chatMessages)
    .where(eq(chatMessages.id, id))
    .limit(1);

  const target = rows[0];
  if (!target) {
    return NextResponse.json(
      { ok: false, error: "Message not found." },
      { status: 404 }
    );
  }

  const isOwner = target.senderId === session.user.id;
  const isModerator = profile.role === "admin" || profile.role === "moderator";

  if (!isOwner && !isModerator) {
    return NextResponse.json(
      { ok: false, error: "You can only delete your own messages." },
      { status: 403 }
    );
  }

  if (!target.deletedAt) {
    await db
      .update(chatMessages)
      .set({
        deletedAt: new Date(),
        deletedBy: session.user.id,
      })
      .where(and(eq(chatMessages.id, id), isNull(chatMessages.deletedAt)));
  }

  return NextResponse.json({
    ok: true,
    deletedId: id,
  });
}
