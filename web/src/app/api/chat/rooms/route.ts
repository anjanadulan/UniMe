import { eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getDb, isDatabaseConfigured } from "@/db";
import { chatRooms } from "@/db/schema";
import { isAdminRole } from "@/lib/auth/admin";
import { getAuth, isAuthConfigured } from "@/lib/auth/auth";
import { ensureUserProfileAndAutoVerify } from "@/lib/auth/verification";
import { canAccessCampusChat } from "@/lib/chat/access";
import { listActiveRooms, toChatRoomDTO } from "@/lib/chat/queries";
import {
  createChatRoomInputSchema,
  ROOM_SLUG_RE,
  slugifyRoomName,
} from "@/lib/validators/chat";

export const dynamic = "force-dynamic";

async function authenticateRoomUser(request: NextRequest) {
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
        { ok: false, error: "Complete onboarding before accessing chat rooms." },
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

  return { ok: true as const, user: session.user, profile };
}

/**
 * GET /api/chat/rooms
 * Accessible to all signed-in, onboarded users (students, moderators, admins).
 */
export async function GET(request: NextRequest) {
  const authResult = await authenticateRoomUser(request);
  if (!authResult.ok) return authResult.response;

  const db = getDb();
  const rooms = await listActiveRooms(db);

  return NextResponse.json(
    {
      ok: true,
      rooms,
    },
    {
      headers: { "Cache-Control": "no-store" },
    }
  );
}

/**
 * POST /api/chat/rooms
 * Restricted strictly to active admins.
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateRoomUser(request);
  if (!authResult.ok) return authResult.response;

  if (
    authResult.profile.accountStatus !== "active" ||
    !isAdminRole(authResult.profile.role)
  ) {
    return NextResponse.json(
      { ok: false, error: "Only admins can create chat rooms." },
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

  const parsed = createChatRoomInputSchema.safeParse(payload);
  if (!parsed.success) {
    const firstError =
      parsed.error.issues[0]?.message ?? "Invalid chat room details.";
    return NextResponse.json(
      { ok: false, error: firstError },
      { status: 400 }
    );
  }

  const resolvedSlug = parsed.data.slug ?? slugifyRoomName(parsed.data.name);
  if (
    !resolvedSlug ||
    resolvedSlug.length < 2 ||
    resolvedSlug.length > 40 ||
    !ROOM_SLUG_RE.test(resolvedSlug)
  ) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Room name must include at least 2 English letters or numbers (or provide a custom slug).",
      },
      { status: 400 }
    );
  }

  const db = getDb();
  const existing = await db
    .select()
    .from(chatRooms)
    .where(eq(chatRooms.slug, resolvedSlug))
    .limit(1);

  if (existing[0]) {
    if (!existing[0].isActive) {
      // Reactivate previously archived room with updated name/description
      const [reactivated] = await db
        .update(chatRooms)
        .set({
          name: parsed.data.name,
          description: parsed.data.description,
          isActive: true,
        })
        .where(eq(chatRooms.id, existing[0].id))
        .returning();

      return NextResponse.json(
        { ok: true, room: toChatRoomDTO(reactivated) },
        { status: 201 }
      );
    }

    return NextResponse.json(
      { ok: false, error: `A room with slug "#${resolvedSlug}" already exists.` },
      { status: 409 }
    );
  }

  const [created] = await db
    .insert(chatRooms)
    .values({
      slug: resolvedSlug,
      name: parsed.data.name,
      description: parsed.data.description,
      isActive: true,
    })
    .returning();

  return NextResponse.json(
    {
      ok: true,
      room: toChatRoomDTO(created),
    },
    { status: 201 }
  );
}
