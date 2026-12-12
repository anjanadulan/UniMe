// Run offline: node --import tsx --test scripts/chat-regression.test.ts
import assert from "node:assert/strict";
import test from "node:test";
import { authStepPath, internalReturnPath } from "../src/lib/auth/return-path";
import {
  acceptRoomPage,
  createRoomFeed,
  isRoomPage,
  mergeIntoFeed,
  pollQuery,
} from "../src/lib/chat/feed";
import type { ChatMessageDTO, ChatRoomDTO } from "../src/lib/chat/queries";

const at = (n: number) => new Date(n * 1000).toISOString();
const room: ChatRoomDTO = {
  id: "a", slug: "general", name: "General", description: null, createdAt: at(0),
};
const message = (n: number, userId = "peer"): ChatMessageDTO => ({
  id: String(n), roomId: room.id, createdAt: at(n), body: "Message " + n,
  replyTo: null, deleted: false,
  author: {
    userId, handle: null, displayName: userId, avatarSeed: userId, avatarUrl: null,
    verificationStatus: "verified", role: "student", universityShortName: null,
  },
});
const page = {
  ok: true as const, room, messages: [message(1)], latestCursor: "first",
  serverTime: at(1), deletedIds: [], hasMoreOlder: false, nextBeforeCursor: null,
};

test("sending never skips a peer message or a deletion; both clocks belong to GET", () => {
  const feed = createRoomFeed(room, page);
  const own = message(3, "me");
  mergeIntoFeed(feed, [own], []);
  assert.equal(pollQuery(feed)?.get("after"), "first");
  assert.equal(pollQuery(feed)?.get("deletedAfter"), at(1));

  const added = acceptRoomPage(feed, {
    ...page, messages: [message(2), own], deletedIds: ["1"],
    latestCursor: "third", serverTime: at(4),
  });
  assert.deepEqual(added.map((m) => m.id), ["2"]);
  assert.deepEqual(feed.messages.map((m) => m.body), ["", "Message 2", "Message 3"]);

  acceptRoomPage(feed, {
    ...page, messages: [], latestCursor: null, deletedIds: ["3"], serverTime: at(5),
  });
  mergeIntoFeed(feed, [own], []); // delayed local response
  assert.equal(feed.messages.at(-1)?.deleted, true);
  assert.equal(pollQuery(feed)?.get("after"), "third");
  assert.equal(pollQuery(feed)?.get("deletedAfter"), at(5));
});

test("a new room cannot poll until its own snapshot succeeds, even on a retry", () => {
  const next = { ...room, id: "b", slug: "study-group" };
  const feed = createRoomFeed(next);
  assert.equal(pollQuery(feed), null);
  assert.equal(isRoomPage(page, next), false);
  assert.equal(isRoomPage({ ...page, room: next }, next), false);
  const empty = { ...page, room: next, messages: [], latestCursor: null };
  assert.ok(isRoomPage(empty, next));
  acceptRoomPage(feed, empty);
  assert.equal(pollQuery(feed)?.get("deletedAfter"), at(1));
  assert.equal(pollQuery(feed)?.has("after"), false);
  assert.equal(pollQuery(createRoomFeed(next)), null);
});

test("a shared room and its query survive both account steps", () => {
  const target = "/chat?room=study-group&topic=study%20tips";
  const login = new URL(authStepPath("/login", target), "https://unime.invalid");
  const next = internalReturnPath(login.searchParams.get("next"));
  assert.equal(next, target);
  const onboarding = new URL(authStepPath("/onboarding", next), login);
  assert.equal(internalReturnPath(onboarding.searchParams.get("next")), target);
  assert.equal(authStepPath("/onboarding", null), "/onboarding");
  assert.equal(internalReturnPath([target, target]), null);
});
