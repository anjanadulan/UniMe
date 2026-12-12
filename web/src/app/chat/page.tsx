import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import AccountShell from "@/components/AccountShell";
import { getDb } from "@/db";
import { authStepPath } from "@/lib/auth/return-path";
import { requireAuthenticatedContext } from "@/lib/auth/session";
import { canAccessCampusChat } from "@/lib/chat/access";
import { listActiveRooms, listRoomMessages } from "@/lib/chat/queries";
import { DEFAULT_CHAT_ROOM_SLUG } from "@/lib/validators/chat";
import { isRequiredProfileComplete } from "@/lib/validators/profile";
import "@/styles/chat-elderbough.css";
import GroupChatClient from "./GroupChatClient";

export const metadata: Metadata = {
  title: "Campus Lounge — UniMe",
  description: "Verified student group chat rooms for UniMe members.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

type GroupChatPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function GroupChatPage({
  searchParams,
}: GroupChatPageProps) {
  const params = await searchParams;
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(params)) {
    if (Array.isArray(value)) value.forEach((v) => query.append(name, v));
    else if (value !== undefined) query.set(name, value);
  }
  const nextPath = query.size ? `/chat?${query}` : "/chat";
  const { user, profile } = await requireAuthenticatedContext(nextPath);

  if (!profile.onboardingCompletedAt || !isRequiredProfileComplete(profile)) {
    redirect(authStepPath("/onboarding", nextPath));
  }

  if (!canAccessCampusChat(profile)) {
    const isPending = profile.verificationStatus === "pending";

    return (
      <AccountShell profile={profile}>
        <div className="account-card account-card--narrow">
          <p className="eyebrow">Campus trust · Verified only</p>
          <h1 className="account-title account-title--sm">
            {isPending
              ? "Verification pending review"
              : "Verify your student status to join Campus Chat"}
          </h1>
          <p className="account-lead">
            {isPending
              ? "Your student ID submission is in the moderator queue. Campus Chat unlocks automatically as soon as your verification is approved."
              : "Campus Chat rooms are open exclusively to verified Sri Lankan university students to keep discussions safe and spam-free."}
          </p>

          <div
            className={`account-alert ${
              isPending ? "account-alert--warn" : "account-alert--ok"
            }`}
          >
            {isPending
              ? "Status: Verification pending · Your ID photo will be permanently deleted once reviewed."
              : "Verify instantly with your university Google email or submit a photo of your student ID card in profile settings."}
          </div>

          <div className="account-form__actions">
            <Link
              className="btn btn--primary"
              href="/settings/profile#verification-h"
            >
              {isPending ? "View verification status" : "Verify student status"}
            </Link>
            <Link className="account-nav-link" href="/">
              Back home
            </Link>
          </div>
        </div>
      </AccountShell>
    );
  }

  const db = getDb();
  const rooms = await listActiveRooms(db);
  if (rooms.length === 0) {
    redirect("/settings/profile");
  }

  const requestedSlug = query.get("room")?.trim().toLowerCase();
  const activeRoom =
    rooms.find((r) => r.slug === requestedSlug) ??
    rooms.find((r) => r.slug === DEFAULT_CHAT_ROOM_SLUG) ??
    rooms[0];

  // Include deletions concurrent with this first snapshot in the next poll.
  const initialServerTime = new Date().toISOString();
  const initial = await listRoomMessages(db, {
    roomId: activeRoom.id,
    limit: 50,
  });

  return (
    <GroupChatClient
      key={activeRoom.id}
      initialRooms={rooms}
      initialRoomSlug={activeRoom.slug}
      currentUser={{
        userId: user.id,
        displayName: profile.displayName,
        handle: profile.handle,
        avatarUrl: profile.avatarUrl,
        avatarSeed: profile.avatarSeed,
        role: profile.role,
        accountStatus: profile.accountStatus,
      }}
      initialMessages={initial.messages}
      initialHasMoreOlder={initial.hasMoreOlder}
      initialNextBeforeCursor={initial.nextBeforeCursor}
      initialLatestCursor={initial.latestCursor}
      initialServerTime={initialServerTime}
    />
  );
}
