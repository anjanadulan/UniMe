"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { signOutAction } from "@/app/auth/actions";
import Brand from "@/components/Brand";
import StudentAvatar from "@/components/StudentAvatar";
import {
  isEnglishAndEmojiOnly,
  MAX_CHAT_MESSAGE_LENGTH,
  normalizeChatInput,
  validateAndPrepareChatMessage,
} from "@/lib/chat/moderation";
import type { ChatMessageDTO, ChatRoomDTO } from "@/lib/chat/queries";
import {
  DEFAULT_CHAT_ROOM_SLUG,
  slugifyRoomName,
} from "@/lib/validators/chat";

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
  const [activeRoomSlug, setActiveRoomSlug] = useState<string>(initialRoomSlug);
  const [switchingRoom, setSwitchingRoom] = useState(false);

  const [messages, setMessages] = useState<ChatMessageDTO[]>(initialMessages);
  const [hasMoreOlder, setHasMoreOlder] = useState(initialHasMoreOlder);
  const [nextBeforeCursor, setNextBeforeCursor] = useState<string | null>(
    initialNextBeforeCursor
  );
  const [loadingOlder, setLoadingOlder] = useState(false);

  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [replyTarget, setReplyTarget] = useState<ChatMessageDTO | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);

  // Rail, header, theme, and composer popover states
  const [railCollapsed, setRailCollapsed] = useState(false);
  const [mobileRailOpen, setMobileRailOpen] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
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

  // Admin-only create room modal & archive state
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

  const activeRoomSlugRef = useRef<string>(initialRoomSlug);
  const latestCursorRef = useRef<string | null>(initialLatestCursor);
  const lastServerTimeRef = useRef<string>(initialServerTime);
  const pollingRef = useRef(false);
  const listRef = useRef<HTMLDivElement | null>(null);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const findInputRef = useRef<HTMLInputElement | null>(null);
  const emojiPopoverRef = useRef<HTMLDivElement | null>(null);
  const roomMenuRef = useRef<HTMLDivElement | null>(null);
  const nearBottomRef = useRef(true);

  const isAdmin =
    currentUser.role === "admin" && currentUser.accountStatus === "active";
  const isModerator =
    currentUser.role === "admin" || currentUser.role === "moderator";
  const canPost = currentUser.accountStatus === "active";

  const activeRoom = useMemo(
    () =>
      rooms.find((r) => r.slug === activeRoomSlug) ??
      rooms.find((r) => r.slug === DEFAULT_CHAT_ROOM_SLUG) ??
      rooms[0],
    [rooms, activeRoomSlug]
  );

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

  // Sync theme state with document dataset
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

  // Auto-resize composer textarea cleanly
  useEffect(() => {
    const el = composerRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [draft]);

  // Close emoji popover on outside click / Escape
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

  // Close room options menu on outside click / Escape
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

  // Close create-room modal or mobile drawer on Escape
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

  const mergeIncoming = useCallback(
    (incoming: ChatMessageDTO[], deletedIds: string[]) => {
      let addedFromOthers = 0;

      setMessages((prev) => {
        const deletedSet = new Set(deletedIds);
        const byId = new Map<string, ChatMessageDTO>();

        for (const msg of prev) {
          if (deletedSet.has(msg.id) && !msg.deleted) {
            byId.set(msg.id, { ...msg, deleted: true, body: "" });
          } else if (
            msg.replyTo &&
            deletedSet.has(msg.replyTo.id) &&
            !msg.replyTo.deleted
          ) {
            byId.set(msg.id, {
              ...msg,
              replyTo: {
                ...msg.replyTo,
                deleted: true,
                bodySnippet: "Message deleted",
              },
            });
          } else {
            byId.set(msg.id, msg);
          }
        }

        for (const msg of incoming) {
          if (!byId.has(msg.id) && msg.author.userId !== currentUser.userId) {
            addedFromOthers += 1;
          }
          byId.set(msg.id, msg);
        }

        return Array.from(byId.values()).sort((a, b) => {
          const timeDiff =
            new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
          if (timeDiff !== 0) return timeDiff;
          return a.id.localeCompare(b.id);
        });
      });

      if (incoming.length > 0) {
        if (nearBottomRef.current) {
          requestAnimationFrame(() => scrollToBottom("smooth"));
        } else if (addedFromOthers > 0) {
          setUnseenCount((prev) => prev + addedFromOthers);
          setShowJump(true);
        }
      }
    },
    [currentUser.userId, scrollToBottom]
  );

  const switchRoom = useCallback(
    async (slug: string, updateUrl = true) => {
      activeRoomSlugRef.current = slug;
      setActiveRoomSlug(slug);
      setSwitchingRoom(true);
      setMobileRailOpen(false);
      setRoomMenuOpen(false);
      setErrorMsg(null);
      setReplyTarget(null);
      setConfirmArchiveSlug(null);
      setUnseenCount(0);
      setShowJump(false);
      latestCursorRef.current = null;

      if (updateUrl && typeof window !== "undefined") {
        const nextUrl =
          slug === DEFAULT_CHAT_ROOM_SLUG
            ? "/chat"
            : `/chat?room=${encodeURIComponent(slug)}`;
        window.history.replaceState(null, "", nextUrl);
      }

      try {
        const params = new URLSearchParams({ room: slug, limit: "50" });
        const res = await fetch(`/api/chat/messages?${params.toString()}`, {
          cache: "no-store",
        });
        const data = (await res.json()) as {
          ok: boolean;
          messages?: ChatMessageDTO[];
          hasMoreOlder?: boolean;
          nextBeforeCursor?: string | null;
          latestCursor?: string | null;
          serverTime?: string;
          error?: string;
        };

        if (activeRoomSlugRef.current !== slug) return;

        if (!res.ok || !data.ok) {
          setErrorMsg(data.error ?? "Could not load chat room.");
          setMessages([]);
          return;
        }

        setMessages(data.messages ?? []);
        setHasMoreOlder(Boolean(data.hasMoreOlder));
        setNextBeforeCursor(data.nextBeforeCursor ?? null);
        latestCursorRef.current = data.latestCursor ?? null;
        if (data.serverTime) {
          lastServerTimeRef.current = data.serverTime;
        }
        setConnectionState("live");
        nearBottomRef.current = true;
        requestAnimationFrame(() => scrollToBottom("auto"));
      } catch {
        if (activeRoomSlugRef.current === slug) {
          setErrorMsg("Network error while switching rooms.");
        }
      } finally {
        if (activeRoomSlugRef.current === slug) {
          setSwitchingRoom(false);
        }
      }
    },
    [scrollToBottom]
  );

  const refreshRooms = useCallback(async () => {
    try {
      const res = await fetch("/api/chat/rooms", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        ok: boolean;
        rooms?: ChatRoomDTO[];
      };
      if (!data.ok || !data.rooms || data.rooms.length === 0) return;

      setRooms(data.rooms);
      const stillExists = data.rooms.some(
        (r) => r.slug === activeRoomSlugRef.current
      );
      if (!stillExists) {
        const fallback =
          data.rooms.find((r) => r.slug === DEFAULT_CHAT_ROOM_SLUG) ??
          data.rooms[0];
        if (fallback) {
          void switchRoom(fallback.slug);
        }
      }
    } catch {
      /* ignore transient refresh errors */
    }
  }, [switchRoom]);

  const pollNow = useCallback(async () => {
    if (pollingRef.current) return;
    const roomSlug = activeRoomSlugRef.current;
    pollingRef.current = true;

    try {
      const params = new URLSearchParams({ room: roomSlug });
      if (latestCursorRef.current) {
        params.set("after", latestCursorRef.current);
        params.set("deletedAfter", lastServerTimeRef.current);
      }

      const res = await fetch(`/api/chat/messages?${params.toString()}`, {
        cache: "no-store",
      });

      if (activeRoomSlugRef.current !== roomSlug) return;

      if (res.status === 404) {
        void refreshRooms();
        return;
      }

      if (!res.ok) {
        setConnectionState("reconnecting");
        return;
      }

      const data = (await res.json()) as {
        ok: boolean;
        messages?: ChatMessageDTO[];
        latestCursor?: string | null;
        deletedIds?: string[];
        serverTime?: string;
      };

      if (activeRoomSlugRef.current !== roomSlug) return;

      if (!data.ok) {
        setConnectionState("reconnecting");
        return;
      }

      setConnectionState("live");
      if (data.serverTime) {
        lastServerTimeRef.current = data.serverTime;
      }
      if (data.latestCursor) {
        latestCursorRef.current = data.latestCursor;
      }

      const incoming = data.messages ?? [];
      const deletedIds = data.deletedIds ?? [];
      if (incoming.length > 0 || deletedIds.length > 0) {
        mergeIncoming(incoming, deletedIds);
      }
    } catch {
      setConnectionState("reconnecting");
    } finally {
      pollingRef.current = false;
    }
  }, [mergeIncoming, refreshRooms]);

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
    if (!nextBeforeCursor || loadingOlder) return;
    const roomSlug = activeRoomSlugRef.current;
    setLoadingOlder(true);
    setErrorMsg(null);

    const el = listRef.current;
    const prevScrollHeight = el?.scrollHeight ?? 0;
    const prevScrollTop = el?.scrollTop ?? 0;

    try {
      const params = new URLSearchParams({
        room: roomSlug,
        before: nextBeforeCursor,
        limit: "50",
      });

      const res = await fetch(`/api/chat/messages?${params.toString()}`, {
        cache: "no-store",
      });
      const data = (await res.json()) as {
        ok: boolean;
        messages?: ChatMessageDTO[];
        hasMoreOlder?: boolean;
        nextBeforeCursor?: string | null;
        error?: string;
      };

      if (activeRoomSlugRef.current !== roomSlug) return;

      if (!res.ok || !data.ok) {
        setErrorMsg(data.error ?? "Could not load older messages.");
        return;
      }

      const older = data.messages ?? [];
      setHasMoreOlder(Boolean(data.hasMoreOlder));
      setNextBeforeCursor(data.nextBeforeCursor ?? null);

      if (older.length > 0) {
        setMessages((prev) => {
          const existingIds = new Set(prev.map((m) => m.id));
          const uniqueOlder = older.filter((m) => !existingIds.has(m.id));
          return [...uniqueOlder, ...prev];
        });

        requestAnimationFrame(() => {
          if (el) {
            const delta = el.scrollHeight - prevScrollHeight;
            el.scrollTop = prevScrollTop + delta;
          }
        });
      }
    } catch {
      setErrorMsg("Network error while loading older messages.");
    } finally {
      setLoadingOlder(false);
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
    const textarea = composerRef.current;
    if (!textarea) {
      setDraft((prev) => (prev + emoji).slice(0, MAX_CHAT_MESSAGE_LENGTH));
      return;
    }

    const start = textarea.selectionStart ?? draft.length;
    const end = textarea.selectionEnd ?? draft.length;
    const next = `${draft.slice(0, start)}${emoji}${draft.slice(end)}`;
    if (next.length > MAX_CHAT_MESSAGE_LENGTH) return;

    setDraft(next);
    setErrorMsg(null);
    requestAnimationFrame(() => {
      textarea.focus();
      const caret = start + emoji.length;
      textarea.setSelectionRange(caret, caret);
    });
  };

  const handleCopyMessage = async (msg: ChatMessageDTO) => {
    try {
      await navigator.clipboard.writeText(msg.body);
      setCopiedMsgId(msg.id);
      setTimeout(() => {
        setCopiedMsgId((cur) => (cur === msg.id ? null : cur));
      }, 1500);
    } catch {
      /* clipboard unavailable */
    }
  };

  const handleShareRoom = async () => {
    try {
      const shareUrl =
        activeRoom.slug === DEFAULT_CHAT_ROOM_SLUG
          ? `${window.location.origin}/chat`
          : `${window.location.origin}/chat?room=${encodeURIComponent(activeRoom.slug)}`;
      await navigator.clipboard.writeText(shareUrl);
      setSharedCopied(true);
      setTimeout(() => setSharedCopied(false), 1800);
    } catch {
      /* clipboard unavailable */
    }
  };

  const handleSend = async () => {
    if (!canPost || sending || switchingRoom) return;

    const checked = validateAndPrepareChatMessage(draft);
    if (!checked.ok) {
      setErrorMsg(checked.error);
      return;
    }

    const roomSlug = activeRoomSlugRef.current;
    setSending(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/chat/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          room: roomSlug,
          body: checked.body,
          replyToId: replyTarget?.id ?? null,
        }),
      });

      const data = (await res.json()) as {
        ok: boolean;
        message?: ChatMessageDTO;
        serverTime?: string;
        error?: string;
      };

      if (!res.ok || !data.ok || !data.message) {
        setErrorMsg(data.error ?? "Failed to send message.");
        return;
      }

      if (activeRoomSlugRef.current !== roomSlug) return;

      const created = data.message;
      setDraft("");
      setReplyTarget(null);
      setEmojiOpen(false);
      if (data.serverTime) {
        lastServerTimeRef.current = data.serverTime;
      }
      latestCursorRef.current = `${created.createdAt}_${created.id}`;

      nearBottomRef.current = true;
      mergeIncoming([created], []);
      requestAnimationFrame(() => {
        scrollToBottom("smooth");
        composerRef.current?.focus();
      });
    } catch {
      setErrorMsg("Network error. Check your connection and try again.");
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (messageId: string) => {
    if (deletingId) return;
    setDeletingId(messageId);
    setErrorMsg(null);

    try {
      const res = await fetch(`/api/chat/messages/${messageId}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { ok: boolean; error?: string };

      if (!res.ok || !data.ok) {
        setErrorMsg(data.error ?? "Could not delete message.");
        return;
      }

      mergeIncoming([], [messageId]);
      if (replyTarget?.id === messageId) {
        setReplyTarget(null);
      }
    } catch {
      setErrorMsg("Network error while deleting message.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleCreateRoom = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!isAdmin || creatingRoom) return;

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
      await switchRoom(createdRoom.slug);
    } catch {
      setCreateRoomError("Network error while creating room.");
    } finally {
      setCreatingRoom(false);
    }
  };

  const handleArchiveRoom = async (slug: string) => {
    if (!isAdmin || archivingRoom || slug === DEFAULT_CHAT_ROOM_SLUG) return;
    setArchivingRoom(true);
    setErrorMsg(null);

    try {
      const res = await fetch(`/api/chat/rooms/${encodeURIComponent(slug)}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { ok: boolean; error?: string };

      if (!res.ok || !data.ok) {
        setErrorMsg(data.error ?? "Could not archive room.");
        return;
      }

      setRooms((prev) => prev.filter((r) => r.slug !== slug));
      setConfirmArchiveSlug(null);
      setRoomMenuOpen(false);
      await switchRoom(DEFAULT_CHAT_ROOM_SLUG);
    } catch {
      setErrorMsg("Network error while archiving room.");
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
    !switchingRoom &&
    draft.trim().length > 0 &&
    !liveCharWarning;
  const previewSlug =
    roomSlugInput.trim().toLowerCase() || slugifyRoomName(roomNameInput);

  return (
    <div className="eb-app">
      {mobileRailOpen && (
        <div
          className="eb-rail-backdrop"
          onClick={() => setMobileRailOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar Rail (Elderbough .rail) */}
      <aside
        className="eb-rail"
        data-collapsed={railCollapsed ? "true" : "false"}
        data-mobile-open={mobileRailOpen ? "true" : "false"}
        aria-label="Chat rooms and navigation"
      >
        <div className="eb-rail-top">
          <Link href="/" className="eb-brand-link" aria-label="UniMe home">
            <Brand />
          </Link>
          <span className="eb-spacer" />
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
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
            >
              <rect
                x="3.5"
                y="4.5"
                width="17"
                height="15"
                rx="3"
                stroke="currentColor"
                strokeWidth="1.6"
              />
              <path
                d="M9.5 4.5v15"
                stroke="currentColor"
                strokeWidth="1.6"
              />
            </svg>
          </button>
        </div>

        <div className="eb-rail-scroll">
          <nav className="eb-nav" aria-label="Chat actions">
            {isAdmin && (
              <button
                type="button"
                className="eb-nav-item"
                onClick={() => {
                  setCreateRoomError(null);
                  setCreateOpen(true);
                  setMobileRailOpen(false);
                }}
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M12 5H7.2A2.2 2.2 0 0 0 5 7.2v9.6A2.2 2.2 0 0 0 7.2 19h9.6a2.2 2.2 0 0 0 2.2-2.2V12"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                  <path
                    d="M16.5 4.5a2.1 2.1 0 1 1 3 3L12 15l-3.5.8.8-3.5 7.2-7.8Z"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinejoin="round"
                  />
                </svg>
                <span>New room</span>
              </button>
            )}

            <button
              type="button"
              className="eb-nav-item"
              data-active={findOpen ? "true" : "false"}
              onClick={() => {
                setFindOpen((prev) => {
                  const next = !prev;
                  if (next) {
                    requestAnimationFrame(() => findInputRef.current?.focus());
                  } else {
                    setRoomQuery("");
                  }
                  return next;
                });
              }}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <circle
                  cx="11"
                  cy="11"
                  r="6.5"
                  stroke="currentColor"
                  strokeWidth="1.6"
                />
                <path
                  d="m16 16 4 4"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
              <span>Find a room</span>
            </button>

            {findOpen && (
              <div className="eb-find-box">
                <input
                  ref={findInputRef}
                  type="text"
                  className="eb-find-input"
                  value={roomQuery}
                  onChange={(e) => setRoomQuery(e.target.value)}
                  placeholder="Filter rooms…"
                  aria-label="Filter chat rooms"
                />
                {roomQuery && (
                  <button
                    type="button"
                    className="eb-find-clear"
                    onClick={() => {
                      setRoomQuery("");
                      findInputRef.current?.focus();
                    }}
                    aria-label="Clear room filter"
                  >
                    ×
                  </button>
                )}
              </div>
            )}

            <Link href="/settings/profile" className="eb-nav-item">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <circle
                  cx="12"
                  cy="8.5"
                  r="3.5"
                  stroke="currentColor"
                  strokeWidth="1.6"
                />
                <path
                  d="M5.5 19.2c1.2-3 3.7-4.5 6.5-4.5s5.3 1.5 6.5 4.5"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
              <span>Profile</span>
            </Link>

            {isModerator && (
              <Link href="/admin/verifications" className="eb-nav-item">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M12 3.5 5 6.5v5.3c0 4.3 3 7.7 7 8.7 4-1 7-4.4 7-8.7V6.5l-7-3Z"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinejoin="round"
                  />
                  <path
                    d="m9.2 12.2 1.9 1.9 3.8-4"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span>Review queue</span>
              </Link>
            )}
          </nav>

          <div className="eb-grp-wrap">
            <p className="eb-grp-label">
              <span>Rooms</span>
              <span>{rooms.length}</span>
            </p>
            <div className="eb-rooms" role="tablist" aria-label="Active chat rooms">
              {filteredRooms.length === 0 ? (
                <p className="eb-rooms-empty">No rooms match “{roomQuery}”</p>
              ) : (
                filteredRooms.map((r) => {
                  const isActive = r.slug === activeRoom.slug;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      className="eb-room-link"
                      data-active={isActive ? "true" : "false"}
                      onClick={() => {
                        if (!isActive) {
                          void switchRoom(r.slug);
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
        </div>

        {/* Pinned Bottom User Bar (Elderbough .rail-user) */}
        <div className="eb-rail-user">
          <Link
            href={currentUser.handle ? `/u/${currentUser.handle}` : "/settings/profile"}
            className="eb-user-link"
            title={
              currentUser.handle
                ? `@${currentUser.handle}`
                : currentUser.displayName
            }
          >
            <StudentAvatar
              avatarUrl={currentUser.avatarUrl}
              avatarSeed={currentUser.avatarSeed}
              displayName={currentUser.displayName}
              size={26}
            />
            <span className="eb-user-name">{currentUser.displayName}</span>
          </Link>

          <button
            type="button"
            className="eb-icon-btn"
            onClick={toggleTheme}
            aria-label={
              theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
            }
            title={theme === "dark" ? "Light mode" : "Dark mode"}
          >
            {theme === "dark" ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="4.2" stroke="currentColor" strokeWidth="1.7" />
                <path
                  d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
              </svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M20.2 14.6A8.5 8.5 0 1 1 9.4 3.8a6.8 6.8 0 0 0 10.8 10.8Z"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinejoin="round"
                />
              </svg>
            )}
          </button>

          <form action={signOutAction}>
            <button
              type="submit"
              className="eb-icon-btn"
              aria-label="Sign out"
              title="Sign out"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M15 16.5v2a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 5 18.5v-13A1.5 1.5 0 0 1 6.5 4h7A1.5 1.5 0 0 1 15 5.5v2"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
                <path
                  d="M10.5 12h9m0 0-3-3m3 3-3 3"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </form>
        </div>
      </aside>

      {/* Main Conversation Pane (Elderbough .pane) */}
      <main className="eb-pane" aria-label={`${activeRoom.name} chat`}>
        <header className="eb-top">
          <button
            type="button"
            className="eb-icon-btn eb-mobile-menu-btn"
            onClick={() => setMobileRailOpen(true)}
            aria-label="Open rooms sidebar"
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
              aria-label="Expand sidebar"
              title="Expand sidebar"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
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
              className="eb-live-dot"
              data-state={connectionState}
              title={
                connectionState === "live"
                  ? "Live · syncing every 3s"
                  : connectionState === "paused"
                    ? "Paused while tab is inactive"
                    : "Reconnecting…"
              }
            />
          </div>

          <div className="eb-top-right" ref={roomMenuRef}>
            <button
              type="button"
              className="eb-share-btn"
              onClick={() => void handleShareRoom()}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M12 15V4.5m0 0L8 8.5m4-4 4 4"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M5 14.5v3A2.5 2.5 0 0 0 7.5 20h9a2.5 2.5 0 0 0 2.5-2.5v-3"
                  stroke="currentColor"
                  strokeWidth="1.6"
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
                  <span className="eb-menu-chip">
                    {connectionState === "live"
                      ? "Live (3s sync)"
                      : connectionState === "paused"
                        ? "Paused"
                        : "Reconnecting"}
                  </span>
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
        </header>

        {/* Centered Conversation Column (Elderbough .stream + .col) */}
        <div
          ref={listRef}
          className="eb-stream"
          onScroll={handleScroll}
          role="log"
          aria-live="polite"
          aria-relevant="additions"
        >
          <div className="eb-col">
            {switchingRoom ? (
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
                          /* Own message: right-aligned soft sage bubble */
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
                              {msg.deleted ? "Message deleted" : msg.body}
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
                          /* Peer message: left-aligned airy unboxed prose + Elderbough tools row */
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

                            <p
                              className={`eb-reply-body${
                                msg.deleted ? " eb-reply-body--deleted" : ""
                              }`}
                            >
                              {msg.deleted ? "Message deleted" : msg.body}
                            </p>

                            {!msg.deleted && (
                              <div className="eb-tools-row">
                                <button
                                  type="button"
                                  className="eb-tool-btn"
                                  aria-label="Copy message"
                                  title="Copy"
                                  onClick={() => void handleCopyMessage(msg)}
                                >
                                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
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
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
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
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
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

        {/* Bottom Composer Dock (Elderbough .dock + .jump + .composer) */}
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

                {(errorMsg || liveCharWarning) && (
                  <div className="eb-inline-alert" role="alert">
                    {errorMsg ?? liveCharWarning}
                  </div>
                )}

                <textarea
                  ref={composerRef}
                  className="eb-composer-field"
                  rows={1}
                  maxLength={MAX_CHAT_MESSAGE_LENGTH}
                  value={draft}
                  onChange={(e) => {
                    setDraft(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  onKeyDown={handleComposerKeyDown}
                  placeholder={`Message #${activeRoom.slug} in English…`}
                  aria-label="Chat message"
                  disabled={sending || switchingRoom}
                />

                <div className="eb-composer-bar">
                  <div className="eb-emoji-anchor" ref={emojiPopoverRef}>
                    <button
                      type="button"
                      className="eb-round-btn"
                      aria-label="Insert emoji"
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
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path
                        d="M12 3.5 5 6.5v5.3c0 4.3 3 7.7 7 8.7 4-1 7-4.4 7-8.7V6.5l-7-3Z"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinejoin="round"
                      />
                    </svg>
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
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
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
              UniMe Campus Chat · English characters &amp; emojis only · Keep it
              respectful.
            </p>
          </div>
        </footer>
      </main>

      {/* Admin-only Create Room modal */}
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
              <h2 id="create-room-title" className="eb-modal__title">
                Create chat room
              </h2>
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
                  placeholder="e.g. Coding Help 💻"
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
                  placeholder="Leave blank to auto-generate"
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
                  placeholder="What is this room for?"
                  disabled={creatingRoom}
                />
              </label>

              <div className="eb-modal-actions">
                <button
                  type="submit"
                  className="eb-btn-primary"
                  disabled={creatingRoom || roomNameInput.trim().length < 2}
                >
                  {creatingRoom ? "Creating…" : "Create room"}
                </button>
                <button
                  type="button"
                  className="eb-btn-ghost"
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
