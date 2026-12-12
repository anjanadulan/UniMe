"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ProfileMenu from "@/components/ProfileMenu";
import { ChatCodeAwareText } from "@/components/ai-elements/MessageResponse";
import Brand from "@/components/Brand";
import StudentAvatar from "@/components/StudentAvatar";
import {
  isEnglishAndEmojiOnly,
  MAX_CHAT_MESSAGE_LENGTH,
  normalizeChatInput,
  validateAndPrepareChatMessage,
} from "@/lib/chat/moderation";
import {
  acceptRoomPage,
  createRoomFeed,
  isRoomPage,
  mergeIntoFeed,
  pollQuery,
} from "@/lib/chat/feed";
import type { ChatMessageDTO, ChatRoomDTO } from "@/lib/chat/queries";
import {
  DEFAULT_CHAT_ROOM_SLUG,
  slugifyRoomName,
} from "@/lib/validators/chat";
import { placeholders } from "@/lib/placeholders";

type GroupChatClientProps = {
  initialRooms: ChatRoomDTO[];
  initialRoomSlug: string;
  currentUser: {
    userId: string;
    displayName: string;
    handle: string | null;
    avatarUrl: string | null;
    avatarSeed: string;
    role: "student" | "moderator" | "admin";
    accountStatus: "active" | "restricted" | "suspended" | "deleted";
  };
  initialMessages: ChatMessageDTO[];
  initialHasMoreOlder: boolean;
  initialNextBeforeCursor: string | null;
  initialLatestCursor: string | null;
  initialServerTime: string;
};

const POLL_INTERVAL_MS = 3000;
const ROOMS_REFRESH_INTERVAL_MS = 30000;

const EMOJI_GROUPS: Array<{ label: string; emojis: string[] }> = [
  {
    label: "Smileys",
    emojis: [
      "😀", "😄", "😁", "😅", "😂", "🤣", "😊", "🙂",
      "😉", "😍", "🤩", "😎", "🤔", "😮", "😴", "🥳",
    ],
  },
  {
    label: "Gestures",
    emojis: [
      "👋", "👍", "👎", "👏", "🙌", "🤝", "🙏", "✌️",
      "🤞", "💪", "👌", "🫡", "🫶", "🔥", "✨", "💯",
    ],
  },
  {
    label: "Campus & Tech",
    emojis: [
      "🎓", "📚", "💻", "⌨️", "🖥️", "🛠️", "⚡", "🚀",
      "🧠", "📝", "📌", "📅", "☕", "🎧", "🏆", "🎯",
    ],
  },
  {
    label: "Reactions",
    emojis: [
      "❤️", "💚", "💙", "⭐", "🎉", "🎊", "✅", "❌",
      "⚠️", "💡", "👀", "💬", "📣", "🌟", "🔔", "🇱🇰",
    ],
  },
];

function formatTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

function formatDayKey(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function formatDayLabel(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const todayKey = formatDayKey(now.toISOString());
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const yesterdayKey = formatDayKey(yesterday.toISOString());
  const key = formatDayKey(iso);

  if (key === todayKey) return "Today";
  if (key === yesterdayKey) return "Yesterday";

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: date.getFullYear() === now.getFullYear() ? undefined : "numeric",
  }).format(date);
}

function truncatePreview(text: string, max = 90): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1)}…`;
}

export default function GroupChatClient({
  initialRooms,
  initialRoomSlug,
  currentUser,
  initialMessages,
  initialHasMoreOlder,
  initialNextBeforeCursor,
  initialLatestCursor,
  initialServerTime,
}: GroupChatClientProps) {
  const [rooms, setRooms] = useState<ChatRoomDTO[]>(initialRooms);
  const [activeRoom, setActiveRoom] = useState(
    () => initialRooms.find((room) => room.slug === initialRoomSlug) ?? initialRooms[0]
  );
  const [roomStatus, setRoomStatus] = useState<"ready" | "loading" | "failed">("ready");
  const roomReady = roomStatus === "ready";

  const [messages, setMessages] = useState<ChatMessageDTO[]>(initialMessages);
  const [hasMoreOlder, setHasMoreOlder] = useState(initialHasMoreOlder);
  const [nextBeforeCursor, setNextBeforeCursor] = useState<string | null>(
    initialNextBeforeCursor
  );
  const [loadingOlder, setLoadingOlder] = useState(false);

  const [composers, setComposers] = useState<
    Record<string, { draft: string; sending: boolean }>
  >({});
  const { draft = "", sending = false } = composers[activeRoom.id] ?? {};
  const setComposer = (draft: string, sending = false) => {
    // The closure is bound to the room where this edit/send began.
    setComposers((prev) => ({ ...prev, [activeRoom.id]: { draft, sending } }));
  };
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [replyTarget, setReplyTarget] = useState<ChatMessageDTO | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);

  const [railCollapsed, setRailCollapsed] = useState(false);
  const [mobileRailOpen, setMobileRailOpen] = useState(false);
  const [roomQuery, setRoomQuery] = useState("");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [sharedCopied, setSharedCopied] = useState(false);
  const [roomMenuOpen, setRoomMenuOpen] = useState(false);

  const [emojiOpen, setEmojiOpen] = useState(false);
  const [emojiGroupIdx, setEmojiGroupIdx] = useState(0);
  const [showJump, setShowJump] = useState(false);
  const [unseenCount, setUnseenCount] = useState(0);
  const [connectionState, setConnectionState] = useState<
    "live" | "paused" | "reconnecting"
  >("live");

  const [createOpen, setCreateOpen] = useState(false);
  const [roomNameInput, setRoomNameInput] = useState("");
  const [roomSlugInput, setRoomSlugInput] = useState("");
  const [roomDescInput, setRoomDescInput] = useState("");
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [createRoomError, setCreateRoomError] = useState<string | null>(null);
  const [confirmArchiveSlug, setConfirmArchiveSlug] = useState<string | null>(
    null
  );
  const [archivingRoom, setArchivingRoom] = useState(false);

  const feedRef = useRef(
    createRoomFeed(activeRoom, {
      messages: initialMessages,
      latestCursor: initialLatestCursor,
      serverTime: initialServerTime,
    })
  );
  const roomsRequestRef = useRef(0);
  const listRef = useRef<HTMLDivElement | null>(null);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const emojiPopoverRef = useRef<HTMLDivElement | null>(null);
  const roomMenuRef = useRef<HTMLDivElement | null>(null);
  const nearBottomRef = useRef(true);

  const isAdmin =
    currentUser.role === "admin" && currentUser.accountStatus === "active";
  const isModerator =
    currentUser.role === "admin" || currentUser.role === "moderator";
  const canPost = currentUser.accountStatus === "active";

  const filteredRooms = useMemo(() => {
    const q = roomQuery.trim().toLowerCase();
    if (!q) return rooms;
    return rooms.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.slug.toLowerCase().includes(q) ||
        (r.description ?? "").toLowerCase().includes(q)
    );
  }, [rooms, roomQuery]);

  useEffect(() => {
    const cur =
      document.documentElement.dataset.theme === "dark" ? "dark" : "light";
    setTheme(cur);
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      document.documentElement.dataset.tone = next;
      document
        .querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
        .forEach((m) => {
          m.content = next === "dark" ? "#081311" : "#fafcfb";
        });
      try {
        localStorage.setItem("unime-theme", next);
      } catch {
        /* storage unavailable */
      }
      return next;
    });
  };

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "auto") => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
    nearBottomRef.current = true;
    setShowJump(false);
    setUnseenCount(0);
  }, []);

  useEffect(() => {
    scrollToBottom("auto");
  }, [scrollToBottom]);

  useEffect(() => {
    const el = composerRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [draft]);

  useEffect(() => {
    if (!emojiOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (
        emojiPopoverRef.current &&
        !emojiPopoverRef.current.contains(event.target as Node)
      ) {
        setEmojiOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setEmojiOpen(false);
        composerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [emojiOpen]);

  useEffect(() => {
    if (!roomMenuOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (
        roomMenuRef.current &&
        !roomMenuRef.current.contains(event.target as Node)
      ) {
        setRoomMenuOpen(false);
        setConfirmArchiveSlug(null);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setRoomMenuOpen(false);
        setConfirmArchiveSlug(null);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [roomMenuOpen]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (createOpen && !creatingRoom) setCreateOpen(false);
      if (mobileRailOpen) setMobileRailOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [createOpen, creatingRoom, mobileRailOpen]);

  const handleScroll = useCallback(() => {
    const el = listRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const isNear = distanceFromBottom < 96;
    nearBottomRef.current = isNear;
    setShowJump(!isNear);
    if (isNear) {
      setUnseenCount(0);
    }
  }, []);

  const publishMessages = useCallback(
    (feed: ReturnType<typeof createRoomFeed>, added: ChatMessageDTO[]) => {
      if (feed !== feedRef.current) return;
      setMessages(feed.messages);
      setReplyTarget((target) =>
        target && feed.deletedIds.has(target.id) ? null : target
      );
      if (!added.length) return;
      if (nearBottomRef.current) {
        requestAnimationFrame(() => {
          if (feed === feedRef.current) scrollToBottom("smooth");
        });
      } else {
        const count = added.filter((m) => m.author.userId !== currentUser.userId).length;
        if (count) {
          setUnseenCount((prev) => prev + count);
          setShowJump(true);
        }
      }
    },
    [currentUser.userId, scrollToBottom]
  );

  const switchRoom = useCallback(
    async (room: ChatRoomDTO) => {
      const feed = createRoomFeed(room);
      feedRef.current = feed;
      setActiveRoom(room);
      setRoomStatus("loading");
      setMessages([]);
      setHasMoreOlder(false);
      setNextBeforeCursor(null);
      setLoadingOlder(false);
      setDeletingId(null);
      setCopiedMsgId(null);
      setSharedCopied(false);
      setEmojiOpen(false);
      setMobileRailOpen(false);
      setRoomMenuOpen(false);
      setErrorMsg(null);
      setReplyTarget(null);
      setConfirmArchiveSlug(null);
      setUnseenCount(0);
      setShowJump(false);

      const nextUrl = room.slug === DEFAULT_CHAT_ROOM_SLUG
        ? "/chat"
        : `/chat?room=${encodeURIComponent(room.slug)}`;
      window.history.replaceState(null, "", nextUrl);

      try {
        const params = new URLSearchParams({ room: room.slug, limit: "50" });
        const res = await fetch(`/api/chat/messages?${params}`, { cache: "no-store" });
        const data = (await res.json()) as { ok: boolean; error?: string };
        if (feedRef.current !== feed) return;
        if (!res.ok || !isRoomPage(data, room)) {
          setErrorMsg(data?.error ?? "Could not load chat room.");
          setRoomStatus("failed");
          return;
        }

        acceptRoomPage(feed, data);
        setMessages(feed.messages);
        setHasMoreOlder(data.hasMoreOlder);
        setNextBeforeCursor(data.nextBeforeCursor);
        setRoomStatus("ready");
        setConnectionState("live");
        nearBottomRef.current = true;
        requestAnimationFrame(() => {
          if (feedRef.current === feed) scrollToBottom("auto");
        });
      } catch {
        if (feedRef.current === feed) {
          feed.cursors = null;
          setErrorMsg("Network error while switching rooms.");
          setRoomStatus("failed");
        }
      }
    },
    [scrollToBottom]
  );

  const refreshRooms = useCallback(async () => {
    const feed = feedRef.current;
    const request = ++roomsRequestRef.current;
    try {
      const res = await fetch("/api/chat/rooms", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        ok: boolean;
        rooms?: ChatRoomDTO[];
      };
      if (feed !== feedRef.current || request !== roomsRequestRef.current) return;
      if (!data.ok || !data.rooms?.length) return;

      setRooms(data.rooms);
      const current = data.rooms.find((r) => r.id === feed.room.id);
      if (current) {
        setActiveRoom(current);
      } else {
        const fallback =
          data.rooms.find((r) => r.slug === DEFAULT_CHAT_ROOM_SLUG) ?? data.rooms[0];
        void switchRoom(fallback);
      }
    } catch {
      /* ignore transient refresh errors */
    }
  }, [switchRoom]);

  const pollNow = useCallback(async () => {
    const feed = feedRef.current;
    const params = pollQuery(feed);
    if (!params) return;
    feed.polling = true;
    try {
      const res = await fetch(`/api/chat/messages?${params}`, { cache: "no-store" });
      if (feed !== feedRef.current) return;
      if (res.status === 404) {
        void refreshRooms();
        return;
      }
      const data = await res.json();
      if (feed !== feedRef.current) return;
      if (!res.ok || !isRoomPage(data, feed.room)) {
        setConnectionState("reconnecting");
        return;
      }

      const added = acceptRoomPage(feed, data);
      if (data.messages.length || data.deletedIds.length) publishMessages(feed, added);
      setConnectionState("live");
    } catch {
      if (feed === feedRef.current) setConnectionState("reconnecting");
    } finally {
      feed.polling = false;
    }
  }, [publishMessages, refreshRooms]);

  useEffect(() => {
    let msgTimer: ReturnType<typeof setInterval> | null = null;
    let roomsTimer: ReturnType<typeof setInterval> | null = null;

    const startPolling = () => {
      if (!msgTimer) {
        setConnectionState("live");
        msgTimer = setInterval(() => {
          if (document.visibilityState === "visible") {
            void pollNow();
          }
        }, POLL_INTERVAL_MS);
      }
      if (!roomsTimer) {
        roomsTimer = setInterval(() => {
          if (document.visibilityState === "visible") {
            void refreshRooms();
          }
        }, ROOMS_REFRESH_INTERVAL_MS);
      }
    };

    const stopPolling = () => {
      if (msgTimer) {
        clearInterval(msgTimer);
        msgTimer = null;
      }
      if (roomsTimer) {
        clearInterval(roomsTimer);
        roomsTimer = null;
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        startPolling();
        void pollNow();
        void refreshRooms();
      } else {
        stopPolling();
        setConnectionState("paused");
      }
    };

    const handleFocus = () => {
      if (document.visibilityState === "visible") {
        void pollNow();
        void refreshRooms();
      }
    };

    if (document.visibilityState === "visible") {
      startPolling();
    } else {
      setConnectionState("paused");
    }

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("focus", handleFocus);

    return () => {
      stopPolling();
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("focus", handleFocus);
    };
  }, [pollNow, refreshRooms]);

  const handleLoadOlder = async () => {
    const feed = feedRef.current;
    if (!roomReady || !feed.cursors || feed.room.id !== activeRoom.id) return;
    if (!nextBeforeCursor || loadingOlder) return;
    setLoadingOlder(true);
    setErrorMsg(null);

    const el = listRef.current;
    const prevScrollHeight = el?.scrollHeight ?? 0;
    const prevScrollTop = el?.scrollTop ?? 0;

    try {
      const params = new URLSearchParams({
        room: feed.room.slug,
        before: nextBeforeCursor,
        limit: "50",
      });

      const res = await fetch(`/api/chat/messages?${params.toString()}`, {
        cache: "no-store",
      });
      const data = (await res.json()) as { ok: boolean; error?: string };
      if (feed !== feedRef.current) return;
      if (!res.ok || !isRoomPage(data, feed.room)) {
        setErrorMsg(data?.error ?? "Could not load older messages.");
        return;
      }

      setHasMoreOlder(data.hasMoreOlder);
      setNextBeforeCursor(data.nextBeforeCursor);
      if (data.messages.length) {
        mergeIntoFeed(feed, data.messages, []);
        setMessages(feed.messages);
        requestAnimationFrame(() => {
          if (el && feed === feedRef.current) {
            const delta = el.scrollHeight - prevScrollHeight;
            el.scrollTop = prevScrollTop + delta;
          }
        });
      }
    } catch {
      if (feed === feedRef.current) setErrorMsg("Network error while loading older messages.");
    } finally {
      if (feed === feedRef.current) setLoadingOlder(false);
    }
  };

  const liveCharWarning = useMemo(() => {
    const normalized = normalizeChatInput(draft);
    if (!normalized) return null;
    if (!isEnglishAndEmojiOnly(normalized)) {
      return "Only English characters, numbers, punctuation, and emojis are allowed.";
    }
    return null;
  }, [draft]);

  const insertEmoji = (emoji: string) => {
    const feed = feedRef.current;
    if (!roomReady || sending || !feed.cursors || feed.room.id !== activeRoom.id) return;
    const textarea = composerRef.current;
    if (!textarea) {
      setComposer((draft + emoji).slice(0, MAX_CHAT_MESSAGE_LENGTH));
      return;
    }

    const start = textarea.selectionStart ?? draft.length;
    const end = textarea.selectionEnd ?? draft.length;
    const next = `${draft.slice(0, start)}${emoji}${draft.slice(end)}`;
    if (next.length > MAX_CHAT_MESSAGE_LENGTH) return;

    setComposer(next);
    setErrorMsg(null);
    requestAnimationFrame(() => {
      if (feed !== feedRef.current) return;
      textarea.focus();
      const caret = start + emoji.length;
      textarea.setSelectionRange(caret, caret);
    });
  };

  const handleCopyMessage = async (msg: ChatMessageDTO) => {
    const feed = feedRef.current;
    try {
      await navigator.clipboard.writeText(msg.body);
      if (feed !== feedRef.current) return;
      setCopiedMsgId(msg.id);
      setTimeout(() => {
        setCopiedMsgId((cur) => (cur === msg.id ? null : cur));
      }, 1500);
    } catch {
      /* clipboard unavailable */
    }
  };

  const handleShareRoom = async () => {
    const feed = feedRef.current;
    try {
      const shareUrl =
        activeRoom.slug === DEFAULT_CHAT_ROOM_SLUG
          ? `${window.location.origin}/chat`
          : `${window.location.origin}/chat?room=${encodeURIComponent(activeRoom.slug)}`;
      await navigator.clipboard.writeText(shareUrl);
      if (feed !== feedRef.current) return;
      setSharedCopied(true);
      setTimeout(() => {
        if (feed === feedRef.current) setSharedCopied(false);
      }, 1800);
    } catch {
      /* clipboard unavailable */
    }
  };

  const handleSend = async () => {
    const feed = feedRef.current;
    if (!canPost || sending || !roomReady || !feed.cursors) return;
    if (feed.room.id !== activeRoom.id) return;
    if (replyTarget && replyTarget.roomId !== activeRoom.id) return;

    const checked = validateAndPrepareChatMessage(draft);
    if (!checked.ok) {
      setErrorMsg(checked.error);
      return;
    }

    setComposer(draft, true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/chat/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          room: feed.room.slug,
          body: checked.body,
          replyToId: replyTarget?.id ?? null,
        }),
      });

      const data = (await res.json()) as {
        ok: boolean;
        message?: ChatMessageDTO;
        error?: string;
      };

      if (!res.ok || !data.ok || data.message?.roomId !== feed.room.id) {
        setComposer(draft);
        if (feed === feedRef.current) setErrorMsg(data.error ?? "Failed to send message.");
        return;
      }

      // Confirm only this room's draft. A POST does not acknowledge a GET.
      setComposer("");
      if (feed !== feedRef.current) return;
      setReplyTarget(null);
      setEmojiOpen(false);
      nearBottomRef.current = true;
      const added = mergeIntoFeed(feed, [data.message], []);
      publishMessages(feed, added);
      requestAnimationFrame(() => {
        if (feed === feedRef.current) composerRef.current?.focus();
      });
    } catch {
      setComposer(draft);
      if (feed === feedRef.current) {
        setErrorMsg("Network error. Check your connection and try again.");
      }
    }
  };

  const handleDelete = async (messageId: string) => {
    const feed = feedRef.current;
    if (deletingId || !roomReady || !feed.cursors || feed.room.id !== activeRoom.id) return;
    setDeletingId(messageId);
    setErrorMsg(null);

    try {
      const res = await fetch(`/api/chat/messages/${messageId}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { ok: boolean; error?: string };

      if (feed !== feedRef.current) return;
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error ?? "Could not delete message.");
        return;
      }

      mergeIntoFeed(feed, [], [messageId]);
      publishMessages(feed, []);
    } catch {
      if (feed === feedRef.current) setErrorMsg("Network error while deleting message.");
    } finally {
      if (feed === feedRef.current) setDeletingId(null);
    }
  };

  const handleCreateRoom = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!isAdmin || creatingRoom) return;

    const feed = feedRef.current;
    setCreatingRoom(true);
    setCreateRoomError(null);

    try {
      const res = await fetch("/api/chat/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: roomNameInput,
          slug: roomSlugInput.trim() || undefined,
          description: roomDescInput,
        }),
      });

      const data = (await res.json()) as {
        ok: boolean;
        room?: ChatRoomDTO;
        error?: string;
      };

      if (!res.ok || !data.ok || !data.room) {
        setCreateRoomError(data.error ?? "Could not create room.");
        return;
      }

      const createdRoom = data.room;
      setRooms((prev) => {
        const filtered = prev.filter((r) => r.slug !== createdRoom.slug);
        return [...filtered, createdRoom];
      });
      setRoomNameInput("");
      setRoomSlugInput("");
      setRoomDescInput("");
      setCreateOpen(false);
      if (feed === feedRef.current) await switchRoom(createdRoom);
    } catch {
      setCreateRoomError("Network error while creating room.");
    } finally {
      setCreatingRoom(false);
    }
  };

  const handleArchiveRoom = async (slug: string) => {
    if (!isAdmin || archivingRoom || slug === DEFAULT_CHAT_ROOM_SLUG) return;
    const feed = feedRef.current;
    setArchivingRoom(true);
    setErrorMsg(null);

    try {
      const res = await fetch(`/api/chat/rooms/${encodeURIComponent(slug)}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { ok: boolean; error?: string };

      if (feed !== feedRef.current) {
        void refreshRooms();
        return;
      }
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error ?? "Could not archive room.");
        return;
      }

      setRooms((prev) => prev.filter((r) => r.slug !== slug));
      setConfirmArchiveSlug(null);
      setRoomMenuOpen(false);
      const fallback = rooms.find((room) => room.slug === DEFAULT_CHAT_ROOM_SLUG);
      if (fallback) await switchRoom(fallback);
      else void refreshRooms();
    } catch {
      if (feed === feedRef.current) setErrorMsg("Network error while archiving room.");
    } finally {
      setArchivingRoom(false);
    }
  };

  const handleComposerKeyDown = (
    event: React.KeyboardEvent<HTMLTextAreaElement>
  ) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void handleSend();
    }
  };

  const charsLeft = MAX_CHAT_MESSAGE_LENGTH - draft.length;
  const canSubmit =
    canPost &&
    !sending &&
    roomReady &&
    draft.trim().length > 0 &&
    !liveCharWarning;
  const previewSlug =
    roomSlugInput.trim().toLowerCase() || slugifyRoomName(roomNameInput);

  return (
    <div className="eb-app">
      {/* Exact same site-header as AccountShell (/settings/profile, /onboarding) */}
      <header className="site-header">
        <div className="wrap site-header__bar">
          <Link className="nav__logo" href="/" aria-label="UniMe home">
            <Brand />
          </Link>
          <div className="account-header__right">
            <ProfileMenu profile={currentUser} />
            <button
              className="site-header__theme"
              type="button"
              onClick={toggleTheme}
              aria-label={
                theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
              }
              aria-pressed={theme === "dark"}
            >
              {theme === "dark" ? (
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <circle cx="12" cy="12" r="4.2" stroke="currentColor" strokeWidth="1.8" />
                  <path
                    d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
              ) : (
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M20.2 14.6A8.5 8.5 0 1 1 9.4 3.8a6.8 6.8 0 0 0 10.8 10.8Z"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
            </button>
          </div>
        </div>
      </header>

      <div className="eb-workspace">
        {mobileRailOpen && (
          <div
            className="eb-rail-backdrop"
            onClick={() => setMobileRailOpen(false)}
            aria-hidden="true"
          />
        )}

        {/* Left Rooms Sidebar */}
        <aside
          className="eb-rail"
          data-collapsed={railCollapsed ? "true" : "false"}
          data-mobile-open={mobileRailOpen ? "true" : "false"}
          aria-label="Chat rooms"
        >
          <div className="eb-rail-head">
            <p className="eb-rail-eyebrow">Campus chat</p>
            <button
              type="button"
              className="eb-icon-btn"
              onClick={() => {
                if (mobileRailOpen) {
                  setMobileRailOpen(false);
                } else {
                  setRailCollapsed(true);
                }
              }}
              aria-label="Collapse rooms sidebar"
              title="Collapse sidebar"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <rect
                  x="3.5"
                  y="4.5"
                  width="17"
                  height="15"
                  rx="3"
                  stroke="currentColor"
                  strokeWidth="1.6"
                />
                <path d="M9.5 4.5v15" stroke="currentColor" strokeWidth="1.6" />
              </svg>
            </button>
          </div>

          <div className="eb-rail-actions">
            {isAdmin && (
              <button
                type="button"
                className="eb-new-room-btn"
                onClick={() => {
                  setCreateRoomError(null);
                  setCreateOpen(true);
                  setMobileRailOpen(false);
                }}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M12 5v14M5 12h14"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
                <span>New room</span>
              </button>
            )}

            <div className="eb-find-box">
              <svg
                className="eb-find-icon"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.7" />
                <path d="m16 16 4 4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
              </svg>
              <input
                type="search"
                enterKeyHint="search"
                className="eb-find-input"
                value={roomQuery}
                onChange={(e) => setRoomQuery(e.target.value)}
                placeholder={placeholders.roomSearch}
                aria-label="Find a room"
              />
              {roomQuery && (
                <button
                  type="button"
                  className="eb-find-clear"
                  onClick={() => setRoomQuery("")}
                  aria-label="Clear room filter"
                >
                  ×
                </button>
              )}
            </div>
          </div>

          <div className="eb-rail-scroll">
            <p className="eb-grp-label">
              <span>Rooms</span>
              <span>{rooms.length}</span>
            </p>
            <div className="eb-rooms" role="tablist" aria-label="Active chat rooms">
              {filteredRooms.length === 0 ? (
                <p className="eb-rooms-empty">No rooms match “{roomQuery}”</p>
              ) : (
                filteredRooms.map((r) => {
                  const isActive = r.id === activeRoom.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      className="eb-room-link"
                      data-active={isActive ? "true" : "false"}
                      onClick={() => {
                        if (!isActive || roomStatus === "failed") {
                          void switchRoom(r);
                        } else {
                          setMobileRailOpen(false);
                        }
                      }}
                    >
                      <span className="eb-room-link__hash" aria-hidden="true">
                        #
                      </span>
                      <span className="eb-room-link__name">{r.name}</span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="eb-rail-user">
            <Link
              href={
                currentUser.handle
                  ? `/u/${currentUser.handle}`
                  : "/settings/profile"
              }
              className="eb-user-link"
            >
              <StudentAvatar
                avatarUrl={currentUser.avatarUrl}
                avatarSeed={currentUser.avatarSeed}
                displayName={currentUser.displayName}
                size={30}
              />
              <span className="eb-user-meta">
                <span className="eb-user-name">{currentUser.displayName}</span>
                {currentUser.handle && (
                  <span className="eb-user-handle">@{currentUser.handle}</span>
                )}
              </span>
            </Link>
          </div>
        </aside>

        {/* Main Chat Pane */}
        <main className="eb-pane" aria-label={`${activeRoom.name} chat`}>
          <div className="eb-room-bar">
            <button
              type="button"
              className="eb-icon-btn eb-mobile-menu-btn"
              onClick={() => setMobileRailOpen((prev) => !prev)}
              aria-label="Open rooms sidebar"
              title="Rooms"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M4 7h16M4 12h16M4 17h16"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
              </svg>
            </button>
            {railCollapsed && (
              <button
                type="button"
                className="eb-icon-btn"
                onClick={() => setRailCollapsed(false)}
                aria-label="Expand rooms sidebar"
                title="Show rooms"
              >
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <rect
                    x="3.5"
                    y="4.5"
                    width="17"
                    height="15"
                    rx="3"
                    stroke="currentColor"
                    strokeWidth="1.6"
                  />
                  <path d="M9.5 4.5v15" stroke="currentColor" strokeWidth="1.6" />
                </svg>
              </button>
            )}

            <div className="eb-title-wrap">
              <h1 className="eb-title">{activeRoom.name}</h1>
              <span className="eb-title-slug">#{activeRoom.slug}</span>
              <span
                className="eb-live-pill"
                data-state={connectionState}
                title={
                  connectionState === "live"
                    ? "Live · syncing every 3s"
                    : connectionState === "paused"
                      ? "Paused while tab is inactive"
                      : "Reconnecting…"
                }
              >
                <span className="eb-live-dot" aria-hidden="true" />
                {connectionState === "live"
                  ? "Live"
                  : connectionState === "paused"
                    ? "Paused"
                    : "Reconnecting"}
              </span>
            </div>

            <div className="eb-top-right" ref={roomMenuRef}>
              <button
                type="button"
                className="eb-share-btn"
                onClick={() => void handleShareRoom()}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M12 15V4.5m0 0L8 8.5m4-4 4 4"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M5 14.5v3A2.5 2.5 0 0 0 7.5 20h9a2.5 2.5 0 0 0 2.5-2.5v-3"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                  />
                </svg>
                <span>{sharedCopied ? "Copied" : "Share"}</span>
              </button>

              <button
                type="button"
                className="eb-icon-btn"
                aria-label="Room info and options"
                aria-expanded={roomMenuOpen}
                onClick={() => {
                  setRoomMenuOpen((prev) => !prev);
                  setConfirmArchiveSlug(null);
                }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <circle cx="6" cy="12" r="1.4" fill="currentColor" />
                  <circle cx="12" cy="12" r="1.4" fill="currentColor" />
                  <circle cx="18" cy="12" r="1.4" fill="currentColor" />
                </svg>
              </button>

              {roomMenuOpen && (
                <div className="eb-menu-popover" role="dialog" aria-label="Room details">
                  <p className="eb-menu-popover__title">
                    {activeRoom.name} <span>#{activeRoom.slug}</span>
                  </p>
                  <p className="eb-menu-popover__desc">
                    {activeRoom.description ??
                      "All-in student group chat across Sri Lankan universities."}
                  </p>
                  <div className="eb-menu-popover__rules">
                    <span className="eb-menu-chip">English + Emojis</span>
                    <span className="eb-menu-chip">Words filtered</span>
                  </div>

                  {isAdmin && activeRoom.slug !== DEFAULT_CHAT_ROOM_SLUG && (
                    <>
                      <div className="eb-menu-divider" />
                      {confirmArchiveSlug === activeRoom.slug ? (
                        <div className="eb-menu-confirm-row">
                          <button
                            type="button"
                            className="eb-menu-danger-btn"
                            onClick={() => void handleArchiveRoom(activeRoom.slug)}
                            disabled={archivingRoom}
                          >
                            {archivingRoom ? "Archiving…" : "Confirm"}
                          </button>
                          <button
                            type="button"
                            className="eb-menu-cancel-btn"
                            onClick={() => setConfirmArchiveSlug(null)}
                            disabled={archivingRoom}
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="eb-menu-danger-btn"
                          onClick={() => setConfirmArchiveSlug(activeRoom.slug)}
                        >
                          Archive room
                        </button>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Centered Conversation Column */}
          <div
            ref={listRef}
            className="eb-stream"
            onScroll={handleScroll}
            role="log"
            aria-live="polite"
            aria-relevant="additions"
          >
            <div className="eb-col">
              {roomStatus === "failed" ? (
                <div className="eb-empty">
                  <p className="eb-empty__sub" role="alert">{errorMsg}</p>
                  <button
                    type="button"
                    className="eb-load-older-btn"
                    onClick={() => void switchRoom(activeRoom)}
                  >
                    Retry loading #{activeRoom.slug}
                  </button>
                </div>
              ) : !roomReady ? (
                <div className="eb-empty">
                  <p className="eb-empty__sub">Loading #{activeRoom.slug}…</p>
                </div>
              ) : (
                <>
                  {hasMoreOlder && (
                    <div className="eb-load-older">
                      <button
                        type="button"
                        className="eb-load-older-btn"
                        onClick={handleLoadOlder}
                        disabled={loadingOlder}
                      >
                        {loadingOlder ? "Loading older…" : "Load older messages"}
                      </button>
                    </div>
                  )}

                  {messages.length === 0 ? (
                    <div className="eb-empty">
                      <p className="eb-empty__title">
                        Welcome to {activeRoom.name} 👋
                      </p>
                      <p className="eb-empty__sub">
                        {activeRoom.description ??
                          "No messages here yet. Say hello in English (emojis welcome) to start the conversation."}
                      </p>
                    </div>
                  ) : (
                    messages.map((msg, idx) => {
                      const prev = idx > 0 ? messages[idx - 1] : null;
                      const showDayDivider =
                        !prev ||
                        formatDayKey(prev.createdAt) !==
                          formatDayKey(msg.createdAt);

                      const isOwn = msg.author.userId === currentUser.userId;
                      const canDelete = !msg.deleted && (isOwn || isModerator);
                      const profileHref = msg.author.handle
                        ? `/u/${msg.author.handle}`
                        : null;

                      return (
                        <div key={msg.id} className="eb-turn-group">
                          {showDayDivider && (
                            <div className="eb-day-divider">
                              <span>{formatDayLabel(msg.createdAt)}</span>
                            </div>
                          )}

                          {isOwn ? (
                            <article className="eb-me-wrap">
                              {msg.replyTo && (
                                <div className="eb-reply-quote eb-reply-quote--me">
                                  <span className="eb-reply-quote__author">
                                    {msg.replyTo.senderDisplayName}
                                  </span>
                                  <span className="eb-reply-quote__body">
                                    {msg.replyTo.bodySnippet}
                                  </span>
                                </div>
                              )}

                              <div
                                className={`eb-bubble${
                                  msg.deleted ? " eb-bubble--deleted" : ""
                                }`}
                              >
                                {msg.deleted ? (
                                  "Message deleted"
                                ) : (
                                  <ChatCodeAwareText text={msg.body} />
                                )}
                              </div>

                              <div className="eb-me-meta">
                                {!msg.deleted && (
                                  <span className="eb-me-actions">
                                    <button
                                      type="button"
                                      className="eb-tool-btn"
                                      aria-label="Copy message"
                                      title="Copy"
                                      onClick={() => void handleCopyMessage(msg)}
                                    >
                                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                        <rect x="9" y="9" width="11" height="11" rx="2" stroke="currentColor" strokeWidth="1.6" />
                                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" stroke="currentColor" strokeWidth="1.6" />
                                      </svg>
                                    </button>
                                    {canPost && (
                                      <button
                                        type="button"
                                        className="eb-tool-btn"
                                        aria-label="Reply to message"
                                        title="Reply"
                                        onClick={() => {
                                          setReplyTarget(msg);
                                          composerRef.current?.focus();
                                        }}
                                      >
                                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                          <path d="M9 14 4 9l5-5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                                          <path d="M20 20v-7a4 4 0 0 0-4-4H4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                                        </svg>
                                      </button>
                                    )}
                                    {canDelete && (
                                      <button
                                        type="button"
                                        className="eb-tool-btn eb-tool-btn--danger"
                                        aria-label="Delete message"
                                        title="Delete"
                                        disabled={deletingId === msg.id}
                                        onClick={() => void handleDelete(msg.id)}
                                      >
                                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                          <path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2m-8 0 1 12a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2l1-12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                                        </svg>
                                      </button>
                                    )}
                                    {copiedMsgId === msg.id && (
                                      <span className="eb-copied-tag">Copied</span>
                                    )}
                                  </span>
                                )}

                                <time
                                  dateTime={msg.createdAt}
                                  title={new Date(msg.createdAt).toLocaleString()}
                                >
                                  {formatTime(msg.createdAt)}
                                </time>
                              </div>
                            </article>
                          ) : (
                            <article className="eb-peer-wrap">
                              <div className="eb-peer-head">
                                {profileHref ? (
                                  <Link
                                    href={profileHref}
                                    aria-label={`View ${msg.author.displayName}'s profile`}
                                  >
                                    <StudentAvatar
                                      avatarUrl={msg.author.avatarUrl}
                                      avatarSeed={msg.author.avatarSeed}
                                      displayName={msg.author.displayName}
                                      size={28}
                                    />
                                  </Link>
                                ) : (
                                  <StudentAvatar
                                    avatarUrl={msg.author.avatarUrl}
                                    avatarSeed={msg.author.avatarSeed}
                                    displayName={msg.author.displayName}
                                    size={28}
                                  />
                                )}

                                {profileHref ? (
                                  <Link
                                    href={profileHref}
                                    className="eb-peer-author"
                                  >
                                    {msg.author.displayName}
                                  </Link>
                                ) : (
                                  <span className="eb-peer-author">
                                    {msg.author.displayName}
                                  </span>
                                )}

                                {msg.author.handle && (
                                  <span className="eb-peer-handle">
                                    @{msg.author.handle}
                                  </span>
                                )}

                                {msg.author.universityShortName && (
                                  <span className="eb-pill eb-pill--uni">
                                    {msg.author.universityShortName}
                                  </span>
                                )}

                                {msg.author.verificationStatus === "verified" && (
                                  <span
                                    className="eb-pill eb-pill--verified"
                                    title="Verified student"
                                  >
                                    Verified
                                  </span>
                                )}

                                {(msg.author.role === "admin" ||
                                  msg.author.role === "moderator") && (
                                  <span className="eb-pill eb-pill--mod">
                                    {msg.author.role === "admin"
                                      ? "Admin"
                                      : "Mod"}
                                  </span>
                                )}

                                <time
                                  className="eb-time"
                                  dateTime={msg.createdAt}
                                  title={new Date(msg.createdAt).toLocaleString()}
                                >
                                  {formatTime(msg.createdAt)}
                                </time>
                              </div>

                              {msg.replyTo && (
                                <div className="eb-reply-quote">
                                  <span className="eb-reply-quote__author">
                                    {msg.replyTo.senderDisplayName}
                                  </span>
                                  <span className="eb-reply-quote__body">
                                    {msg.replyTo.bodySnippet}
                                  </span>
                                </div>
                              )}

                              <div
                                className={`eb-peer-bubble${
                                  msg.deleted ? " eb-peer-bubble--deleted" : ""
                                }`}
                              >
                                {msg.deleted ? (
                                  "Message deleted"
                                ) : (
                                  <ChatCodeAwareText text={msg.body} />
                                )}
                              </div>

                              {!msg.deleted && (
                                <div className="eb-tools-row">
                                  <button
                                    type="button"
                                    className="eb-tool-btn"
                                    aria-label="Copy message"
                                    title="Copy"
                                    onClick={() => void handleCopyMessage(msg)}
                                  >
                                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                      <rect x="9" y="9" width="11" height="11" rx="2" stroke="currentColor" strokeWidth="1.6" />
                                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" stroke="currentColor" strokeWidth="1.6" />
                                    </svg>
                                  </button>
                                  {canPost && (
                                    <button
                                      type="button"
                                      className="eb-tool-btn"
                                      aria-label="Reply to message"
                                      title="Reply"
                                      onClick={() => {
                                        setReplyTarget(msg);
                                        composerRef.current?.focus();
                                      }}
                                    >
                                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                        <path d="M9 14 4 9l5-5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                                        <path d="M20 20v-7a4 4 0 0 0-4-4H4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                                      </svg>
                                    </button>
                                  )}
                                  {canDelete && (
                                    <button
                                      type="button"
                                      className="eb-tool-btn eb-tool-btn--danger"
                                      aria-label="Delete message"
                                      title="Delete"
                                      disabled={deletingId === msg.id}
                                      onClick={() => void handleDelete(msg.id)}
                                    >
                                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                        <path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2m-8 0 1 12a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2l1-12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                                      </svg>
                                    </button>
                                  )}
                                  {copiedMsgId === msg.id && (
                                    <span className="eb-copied-tag">Copied</span>
                                  )}
                                </div>
                              )}
                            </article>
                          )}
                        </div>
                      );
                    })
                  )}
                </>
              )}
            </div>
          </div>

          {/* Bottom Composer Dock */}
          <footer className="eb-dock">
            <div className="eb-dock-inner">
              {(showJump || unseenCount > 0) && (
                <button
                  type="button"
                  className="eb-jump"
                  onClick={() => scrollToBottom("smooth")}
                  aria-label="Scroll to latest messages"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                      d="M12 5v14m0 0-5.5-5.5M12 19l5.5-5.5"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  {unseenCount > 0 && <span>{unseenCount} new</span>}
                </button>
              )}

              {!canPost ? (
                <div className="eb-restricted-note">
                  Your account is currently restricted from posting in chat rooms.
                </div>
              ) : (
                <div className="eb-composer">
                  {replyTarget && (
                    <div className="eb-reply-banner">
                      <div className="eb-reply-banner__text">
                        <strong>
                          Replying to {replyTarget.author.displayName}:
                        </strong>{" "}
                        <span>{truncatePreview(replyTarget.body)}</span>
                      </div>
                      <button
                        type="button"
                        className="eb-icon-btn"
                        style={{ width: 24, height: 24 }}
                        onClick={() => setReplyTarget(null)}
                        aria-label="Cancel reply"
                      >
                        ×
                      </button>
                    </div>
                  )}

                  {roomReady && (errorMsg || liveCharWarning) && (
                    <div className="eb-inline-alert" role="alert">
                      {errorMsg ?? liveCharWarning}
                    </div>
                  )}

                  <textarea
                    ref={composerRef}
                    className="eb-composer-field"
                    rows={1}
                    enterKeyHint="send"
                    maxLength={MAX_CHAT_MESSAGE_LENGTH}
                    value={draft}
                    onChange={(e) => {
                      setComposer(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    onKeyDown={handleComposerKeyDown}
                    placeholder={`Message #${activeRoom.slug} in English…`}
                    aria-label="Chat message"
                    disabled={sending || !roomReady}
                  />

                  <div className="eb-composer-bar">
                    <div className="eb-emoji-anchor" ref={emojiPopoverRef}>
                      <button
                        type="button"
                        className="eb-round-btn"
                        aria-label="Insert emoji"
                        disabled={sending || !roomReady}
                        aria-expanded={emojiOpen}
                        onClick={() => setEmojiOpen((prev) => !prev)}
                        title="Insert emoji"
                      >
                        😊
                      </button>

                      {emojiOpen && (
                        <div
                          className="eb-emoji-popover"
                          role="dialog"
                          aria-label="Emoji picker"
                        >
                          <div className="eb-emoji-tabs" role="tablist">
                            {EMOJI_GROUPS.map((group, idx) => (
                              <button
                                key={group.label}
                                type="button"
                                role="tab"
                                aria-selected={emojiGroupIdx === idx}
                                className="eb-emoji-tab"
                                data-active={emojiGroupIdx === idx}
                                onClick={() => setEmojiGroupIdx(idx)}
                              >
                                {group.label}
                              </button>
                            ))}
                          </div>
                          <div className="eb-emoji-grid">
                            {EMOJI_GROUPS[emojiGroupIdx].emojis.map((emoji) => (
                              <button
                                key={`${emojiGroupIdx}-${emoji}`}
                                type="button"
                                className="eb-emoji-cell"
                                onClick={() => insertEmoji(emoji)}
                                aria-label={`Insert ${emoji}`}
                              >
                                {emoji}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <span className="eb-chip-hint">
                      <span>English &amp; emojis</span>
                    </span>

                    <div className="eb-composer-tail">
                      {draft.length >= 750 && (
                        <span
                          className={`eb-chars-left${
                            charsLeft <= 50 ? " eb-chars-left--warn" : ""
                          }`}
                        >
                          {charsLeft}
                        </span>
                      )}

                      <button
                        type="button"
                        className="eb-send-cta"
                        data-ready={canSubmit ? "true" : "false"}
                        onClick={() => void handleSend()}
                        disabled={!canSubmit}
                        aria-label={sending ? "Sending message" : "Send message"}
                        title="Send (Enter)"
                      >
                        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                          <path
                            d="M12 19V5m0 0-5.5 5.5M12 5l5.5 5.5"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <p className="eb-fineprint">
                UniMe Campus Chat · English characters &amp; emojis only ·
                Respectful student community
              </p>
            </div>
          </footer>
        </main>
      </div>

      {/* Admin-only Create Room Modal */}
      {isAdmin && createOpen && (
        <div
          className="eb-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-room-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !creatingRoom) {
              setCreateOpen(false);
            }
          }}
        >
          <div className="eb-modal">
            <div className="eb-modal__head">
              <div>
                <p className="eb-rail-eyebrow" style={{ marginBottom: 6 }}>
                  Admin · Rooms
                </p>
                <h2 id="create-room-title" className="eb-modal__title">
                  Create chat room
                </h2>
              </div>
              <button
                type="button"
                className="eb-icon-btn"
                aria-label="Close modal"
                onClick={() => setCreateOpen(false)}
                disabled={creatingRoom}
              >
                ×
              </button>
            </div>
            <p className="eb-modal__sub">
              All signed-in students, moderators, and admins will be able to
              open and chat in this room.
            </p>

            {createRoomError && (
              <div className="eb-inline-alert" role="alert">
                {createRoomError}
              </div>
            )}

            <form className="eb-modal-form" onSubmit={handleCreateRoom}>
              <label className="eb-modal-field">
                <span>Room name</span>
                <input
                  type="text"
                  required
                  maxLength={40}
                  value={roomNameInput}
                  onChange={(e) => setRoomNameInput(e.target.value)}
                  placeholder={placeholders.roomName}
                  autoFocus
                  disabled={creatingRoom}
                />
                <span className="eb-modal-hint">
                  Slug preview: <code>#{previewSlug || "room-slug"}</code>
                </span>
              </label>

              <label className="eb-modal-field">
                <span>Custom slug (optional)</span>
                <input
                  type="text"
                  maxLength={40}
                  value={roomSlugInput}
                  onChange={(e) => setRoomSlugInput(e.target.value)}
                  placeholder={placeholders.roomSlug}
                  disabled={creatingRoom}
                />
              </label>

              <label className="eb-modal-field">
                <span>Description (optional)</span>
                <textarea
                  rows={2}
                  maxLength={160}
                  value={roomDescInput}
                  onChange={(e) => setRoomDescInput(e.target.value)}
                  placeholder={placeholders.roomDescription}
                  disabled={creatingRoom}
                />
              </label>

              <div className="eb-modal-actions">
                <button
                  type="submit"
                  className="btn btn--primary"
                  disabled={creatingRoom || roomNameInput.trim().length < 2}
                >
                  {creatingRoom ? "Creating…" : "Create room"}
                </button>
                <button
                  type="button"
                  className="account-nav-link"
                  onClick={() => setCreateOpen(false)}
                  disabled={creatingRoom}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
