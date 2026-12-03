import { and, eq, isNull, sql } from "drizzle-orm";
import { after, NextResponse, type NextRequest } from "next/server";
import { getDb, isDatabaseConfigured } from "@/db";
import { chatMessages } from "@/db/schema";
import { getAuth, isAuthConfigured } from "@/lib/auth/auth";
import { ensureUserProfileAndAutoVerify } from "@/lib/auth/verification";
import { canAccessCampusChat } from "@/lib/chat/access";
import { validateAndPrepareChatMessage } from "@/lib/chat/moderation";
import {
  checkSendRateLimit,
  decodeChatCursor,
  getHydratedMessageById,
  getOrCreateActiveRoom,
  listRoomMessages,
  pruneRoomMessages,
} from "@/lib/chat/queries";
import {
  DEFAULT_CHAT_ROOM_SLUG,
  listMessagesQuerySchema,
  sendMessageInputSchema,
} from "@/lib/validators/chat";

export const dynamic = "force-dynamic";

async function authenticateChatUser(request: NextRequest) {
  if (!isAuthConfigured() || !isDatabaseConfigured()) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { ok: false, error: "Chat service is not configured yet." },
        { status: 503 }
      ),
    };
  }

  const session = await getAuth().api.getSession({
    headers: request.headers,
  });

  if (!session?.user) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { ok: false, error: "Sign in required." },
        { status: 401 }
      ),
    };
  }

  const { profile } = await ensureUserProfileAndAutoVerify(session.user);

  if (
    profile.accountStatus === "suspended" ||
    profile.accountStatus === "deleted"
  ) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { ok: false, error: "Account unavailable." },
        { status: 403 }
      ),
    };
  }

  if (!profile.onboardingCompletedAt) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { ok: false, error: "Complete onboarding before joining Campus Lounge." },
        { status: 403 }
      ),
    };
  }

  if (!canAccessCampusChat(profile)) {
    return {
      ok: false as const,
      response: NextResponse.json(
        {
          ok: false,
          code: "verification_required",
          error: "Student verification is required to access Campus Chat.",
        },
        { status: 403 }
      ),
    };
  }

  return {
    ok: true as const,
    user: session.user,
    profile,
  };
}

export async function GET(request: NextRequest) {
  const authResult = await authenticateChatUser(request);
  if (!authResult.ok) return authResult.response;

  const url = request.nextUrl;
  const parsed = listMessagesQuerySchema.safeParse({
    room: url.searchParams.get("room") ?? DEFAULT_CHAT_ROOM_SLUG,
    after: url.searchParams.get("after") ?? undefined,
    before: url.searchParams.get("before") ?? undefined,
    deletedAfter: url.searchParams.get("deletedAfter") ?? undefined,
    limit: url.searchParams.get("limit") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Invalid chat query parameters." },
      { status: 400 }
    );
  }

  const afterCursor = parsed.data.after
    ? decodeChatCursor(parsed.data.after)
    : null;
  if (parsed.data.after && !afterCursor) {
    return NextResponse.json(
      { ok: false, error: "Invalid after cursor." },
      { status: 400 }
    );
  }

  const beforeCursor = parsed.data.before
    ? decodeChatCursor(parsed.data.before)
    : null;
  if (parsed.data.before && !beforeCursor) {
    return NextResponse.json(
      { ok: false, error: "Invalid before cursor." },
      { status: 400 }
    );
  }

  const deletedAfterDate = parsed.data.deletedAfter
    ? new Date(parsed.data.deletedAfter)
    : null;

  const db = getDb();
  const room = await getOrCreateActiveRoom(db, parsed.data.room);
  if (!room) {
    return NextResponse.json(
      { ok: false, error: "Chat room not found." },
      { status: 404 }
    );
  }

  const serverTime = new Date().toISOString();
  const result = await listRoomMessages(db, {
    roomId: room.id,
    after: afterCursor,
    before: beforeCursor,
    deletedAfter: deletedAfterDate,
    limit: parsed.data.limit,
  });

  return NextResponse.json(
    {
      ok: true,
      room: {
        id: room.id,
        slug: room.slug,
        name: room.name,
        description: room.description,
      },
      ...result,
      serverTime,
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}

export async function POST(request: NextRequest) {
  const authResult = await authenticateChatUser(request);
  if (!authResult.ok) return authResult.response;

  if (authResult.profile.accountStatus !== "active") {
    return NextResponse.json(
      {
        ok: false,
        error: "Your account is currently restricted from sending messages.",
      },
      { status: 403 }
    );
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const parsed = sendMessageInputSchema.safeParse(payload);
  if (!parsed.success) {
    const firstError =
      parsed.error.issues[0]?.message ?? "Invalid message content.";
    return NextResponse.json(
      { ok: false, error: firstError },
      { status: 400 }
    );
  }

  const checked = validateAndPrepareChatMessage(parsed.data.body);
  if (!checked.ok) {
    return NextResponse.json(
      { ok: false, code: checked.code, error: checked.error },
      { status: 400 }
    );
  }

  const db = getDb();
  const room = await getOrCreateActiveRoom(db, parsed.data.room);
  if (!room) {
    return NextResponse.json(
      { ok: false, error: "Chat room not found." },
      { status: 404 }
    );
  }

  const rateCheck = await checkSendRateLimit(
    db,
    authResult.user.id,
    checked.body
  );
  if (!rateCheck.allowed) {
    return NextResponse.json(
      { ok: false, error: rateCheck.reason },
      {
        status: 429,
        headers: { "Retry-After": String(rateCheck.retryAfterSec) },
      }
    );
  }

  let replyToId: string | null = null;
  if (parsed.data.replyToId) {
    const parentRows = await db
      .select({ id: chatMessages.id })
      .from(chatMessages)
      .where(
        and(
          eq(chatMessages.id, parsed.data.replyToId),
          eq(chatMessages.roomId, room.id),
          isNull(chatMessages.deletedAt)
        )
      )
      .limit(1);

    if (!parentRows[0]) {
      return NextResponse.json(
        { ok: false, error: "The message you are replying to is no longer available." },
        { status: 400 }
      );
    }
    replyToId = parentRows[0].id;
  }

  // Hold the room active through the insert so an administrator cannot archive it mid-send.
  const inserted = await db.execute<{ id: string }>(sql`
    with writable_room as (
      select id from chat_rooms where id = ${room.id} and is_active for share
    )
    insert into chat_messages (room_id, sender_id, body, reply_to_id)
    select id, ${authResult.user.id}, ${checked.body}, ${replyToId}::uuid from writable_room
    returning id
  `);
  const [posted] = inserted.rows;
  if (!posted) return NextResponse.json({ ok: false, error: "Chat room not found." }, { status: 404 });

  const message = await getHydratedMessageById(db, posted.id);

  // Probabilistic non-blocking rolling retention (~10% of sends) keeps Neon storage tiny
  if (Math.random() < 0.1) {
    after(async () => {
      try {
        await pruneRoomMessages(db, room.id);
      } catch (err) {
        console.warn("Non-fatal chat retention prune failed:", err);
      }
    });
  }

  return NextResponse.json(
    {
      ok: true,
      message,
      serverTime: new Date().toISOString(),
    },
    { status: 201 }
  );
}
