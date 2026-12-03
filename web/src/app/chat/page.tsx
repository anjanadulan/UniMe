import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { signOutAction } from "@/app/auth/actions";
import AccountShell from "@/components/AccountShell";
import { getDb } from "@/db";
import { requireAuthenticatedContext } from "@/lib/auth/session";
import { listActiveRooms, listRoomMessages } from "@/lib/chat/queries";
import { DEFAULT_CHAT_ROOM_SLUG } from "@/lib/validators/chat";
import GroupChatClient from "./GroupChatClient";

export const metadata: Metadata = {
  title: "Campus Lounge — UniMe",
  description: "All-in student group chat rooms for UniMe members.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

type GroupChatPageProps = {
  searchParams: Promise<{ room?: string }>;
};

export default async function GroupChatPage({
  searchParams,
}: GroupChatPageProps) {
  const [{ user, profile }, params] = await Promise.all([
    requireAuthenticatedContext(),
    searchParams,
  ]);

  if (!profile.onboardingCompletedAt) {
    redirect("/onboarding");
  }

  const db = getDb();
  const rooms = await listActiveRooms(db);
  if (rooms.length === 0) {
    redirect("/settings/profile");
  }

  const requestedSlug = params.room?.trim().toLowerCase();
  const activeRoom =
    rooms.find((r) => r.slug === requestedSlug) ??
    rooms.find((r) => r.slug === DEFAULT_CHAT_ROOM_SLUG) ??
    rooms[0];

  const initial = await listRoomMessages(db, {
    roomId: activeRoom.id,
    limit: 50,
  });

  const isModerator = profile.role === "admin" || profile.role === "moderator";

  return (
    <AccountShell
      rightSlot={
        <>
          {isModerator && (
            <Link className="account-nav-link" href="/admin/verifications">
              Review queue
            </Link>
          )}
          <Link className="account-nav-link" href="/settings/profile">
            Profile
          </Link>
          <form action={signOutAction}>
            <button type="submit" className="account-nav-link">
              Sign out
            </button>
          </form>
        </>
      }
    >
      <GroupChatClient
        initialRooms={rooms}
        initialRoomSlug={activeRoom.slug}
        currentUser={{
          userId: user.id,
          displayName: profile.displayName,
          handle: profile.handle,
          role: profile.role,
          accountStatus: profile.accountStatus,
        }}
        initialMessages={initial.messages}
        initialHasMoreOlder={initial.hasMoreOlder}
        initialNextBeforeCursor={initial.nextBeforeCursor}
        initialLatestCursor={initial.latestCursor}
        initialServerTime={new Date().toISOString()}
      />
    </AccountShell>
  );
}
