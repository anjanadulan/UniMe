"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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

  const [emojiOpen, setEmojiOpen] = useState(false);
  const [emojiGroupIdx, setEmojiGroupIdx] = useState(0);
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
  const emojiPopoverRef = useRef<HTMLDivElement | null>(null);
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

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "auto") => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
    nearBottomRef.current = true;
    setUnseenCount(0);
  }, []);

  useEffect(() => {
    scrollToBottom("auto");
  }, [scrollToBottom]);

  // Close emoji popover on outside click or Escape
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

  // Close admin create-room modal on Escape
  useEffect(() => {
    if (!createOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !creatingRoom) {
        setCreateOpen(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [createOpen, creatingRoom]);

  const handleScroll = useCallback(() => {
    const el = listRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const isNear = distanceFromBottom < 96;
    nearBottomRef.current = isNear;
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
      setErrorMsg(null);
      setReplyTarget(null);
      setConfirmArchiveSlug(null);
      setUnseenCount(0);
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

        // Ignore stale response if user already switched again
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
      /* ignore transient room list refresh errors */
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
        // Active room was archived by an admin; refresh rooms and fall back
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

  // Adaptive 3s message polling + 30s room-list sync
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
  const previewSlug =
    roomSlugInput.trim().toLowerCase() || slugifyRoomName(roomNameInput);

  return (
    <section className="chat-shell" aria-label="UniMe group chat rooms">
      {/* Room switcher bar — visible to students, moderators, and admins */}
      <nav className="chat-roombar" aria-label="Chat rooms">
        <div className="chat-roombar__tabs" role="tablist">
          {rooms.map((r) => {
            const isActive = r.slug === activeRoom.slug;
            return (
              <button
                key={r.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className="chat-room-tab"
                data-active={isActive}
                onClick={() => {
                  if (!isActive) void switchRoom(r.slug);
                }}
              >
                <span className="chat-room-tab__hash" aria-hidden="true">
                  #
                </span>
                <span>{r.name}</span>
              </button>
            );
          })}
        </div>

        {isAdmin && (
          <button
            type="button"
            className="chat-room-add-btn"
            onClick={() => {
              setCreateRoomError(null);
              setCreateOpen(true);
            }}
          >
            + New room
          </button>
        )}
      </nav>

      <header className="chat-header">
        <div className="chat-header__meta">
          <div className="chat-header__title-row">
            <h1 className="chat-header__title">{activeRoom.name}</h1>
            <span className="chat-room-slug">#{activeRoom.slug}</span>
            <span
              className={`chat-status-pill chat-status-pill--${connectionState}`}
              title={
                connectionState === "live"
                  ? "Syncing every 3 seconds"
                  : connectionState === "paused"
                    ? "Paused while tab is inactive"
                    : "Retrying connection"
              }
            >
              <span className="chat-status-pill__dot" aria-hidden="true" />
              {connectionState === "live"
                ? "Live"
                : connectionState === "paused"
                  ? "Paused"
                  : "Reconnecting"}
            </span>
          </div>
          <p className="chat-header__desc">
            {activeRoom.description ??
              "All-in student group chat across Sri Lankan universities. English & emojis only."}
          </p>
        </div>

        <div className="chat-header__rules" aria-label="Chat rules and admin controls">
          <span className="chat-rule-chip">English + Emojis</span>
          <span className="chat-rule-chip">Filtered</span>
          {isAdmin && activeRoom.slug !== DEFAULT_CHAT_ROOM_SLUG && (
            confirmArchiveSlug === activeRoom.slug ? (
              <div className="chat-archive-confirm">
                <button
                  type="button"
                  className="chat-action-btn chat-action-btn--danger"
                  onClick={() => void handleArchiveRoom(activeRoom.slug)}
                  disabled={archivingRoom}
                >
                  {archivingRoom ? "Archiving…" : "Confirm archive"}
                </button>
                <button
                  type="button"
                  className="chat-action-btn"
                  onClick={() => setConfirmArchiveSlug(null)}
                  disabled={archivingRoom}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="chat-action-btn chat-action-btn--danger"
                onClick={() => setConfirmArchiveSlug(activeRoom.slug)}
              >
                Archive room
              </button>
            )
          )}
        </div>
      </header>

      <div
        ref={listRef}
        className="chat-stream"
        onScroll={handleScroll}
        role="log"
        aria-live="polite"
        aria-relevant="additions"
      >
        {switchingRoom ? (
          <div className="chat-empty">
            <p className="chat-empty__sub">Loading #{activeRoom.slug}…</p>
          </div>
        ) : (
          <>
            {hasMoreOlder && (
              <div className="chat-load-older">
                <button
                  type="button"
                  className="account-nav-link"
                  onClick={handleLoadOlder}
                  disabled={loadingOlder}
                >
                  {loadingOlder
                    ? "Loading older messages…"
                    : "Load older messages"}
                </button>
              </div>
            )}

            {messages.length === 0 ? (
              <div className="chat-empty">
                <p className="chat-empty__title">
                  Welcome to {activeRoom.name} 👋
                </p>
                <p className="chat-empty__sub">
                  No messages here yet. Say hello in English (emojis welcome) to
                  start the conversation.
                </p>
              </div>
            ) : (
              messages.map((msg, idx) => {
                const prev = idx > 0 ? messages[idx - 1] : null;
                const showDayDivider =
                  !prev ||
                  formatDayKey(prev.createdAt) !== formatDayKey(msg.createdAt);

                const isOwn = msg.author.userId === currentUser.userId;
                const canDelete = !msg.deleted && (isOwn || isModerator);
                const profileHref = msg.author.handle
                  ? `/u/${msg.author.handle}`
                  : null;

                return (
                  <div key={msg.id} className="chat-item-group">
                    {showDayDivider && (
                      <div className="chat-day-divider">
                        <span>{formatDayLabel(msg.createdAt)}</span>
                      </div>
                    )}

                    <article
                      className={`chat-msg${isOwn ? " chat-msg--own" : ""}${
                        msg.deleted ? " chat-msg--deleted" : ""
                      }`}
                    >
                      <div className="chat-msg__avatar">
                        {profileHref ? (
                          <Link
                            href={profileHref}
                            aria-label={`View ${msg.author.displayName}'s profile`}
                          >
                            <StudentAvatar
                              avatarUrl={msg.author.avatarUrl}
                              avatarSeed={msg.author.avatarSeed}
                              displayName={msg.author.displayName}
                              size={36}
                            />
                          </Link>
                        ) : (
                          <StudentAvatar
                            avatarUrl={msg.author.avatarUrl}
                            avatarSeed={msg.author.avatarSeed}
                            displayName={msg.author.displayName}
                            size={36}
                          />
                        )}
                      </div>

                      <div className="chat-msg__content">
                        <div className="chat-msg__meta">
                          {profileHref ? (
                            <Link
                              href={profileHref}
                              className="chat-msg__author"
                            >
                              {msg.author.displayName}
                            </Link>
                          ) : (
                            <span className="chat-msg__author">
                              {msg.author.displayName}
                            </span>
                          )}

                          {msg.author.handle && (
                            <span className="chat-msg__handle">
                              @{msg.author.handle}
                            </span>
                          )}

                          {msg.author.universityShortName && (
                            <span className="chat-badge chat-badge--uni">
                              {msg.author.universityShortName}
                            </span>
                          )}

                          {msg.author.verificationStatus === "verified" && (
                            <span
                              className="chat-badge chat-badge--verified"
                              title="Verified student"
                            >
                              Verified
                            </span>
                          )}

                          {(msg.author.role === "admin" ||
                            msg.author.role === "moderator") && (
                            <span className="chat-badge chat-badge--mod">
                              {msg.author.role === "admin" ? "Admin" : "Mod"}
                            </span>
                          )}

                          <time
                            className="chat-msg__time"
                            dateTime={msg.createdAt}
                            title={new Date(msg.createdAt).toLocaleString()}
                          >
                            {formatTime(msg.createdAt)}
                          </time>
                        </div>

                        {msg.replyTo && (
                          <div className="chat-reply-quote">
                            <span className="chat-reply-quote__author">
                              {msg.replyTo.senderDisplayName}
                            </span>
                            <span className="chat-reply-quote__body">
                              {msg.replyTo.bodySnippet}
                            </span>
                          </div>
                        )}

                        {msg.deleted ? (
                          <p className="chat-msg__body chat-msg__body--deleted">
                            Message deleted
                          </p>
                        ) : (
                          <p className="chat-msg__body">{msg.body}</p>
                        )}

                        {!msg.deleted && (
                          <div className="chat-msg__actions">
                            {canPost && (
                              <button
                                type="button"
                                className="chat-action-btn"
                                onClick={() => {
                                  setReplyTarget(msg);
                                  composerRef.current?.focus();
                                }}
                              >
                                Reply
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                className="chat-action-btn chat-action-btn--danger"
                                onClick={() => void handleDelete(msg.id)}
                                disabled={deletingId === msg.id}
                              >
                                {deletingId === msg.id ? "Deleting…" : "Delete"}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </article>
                  </div>
                );
              })
            )}
          </>
        )}
      </div>

      {unseenCount > 0 && (
        <div className="chat-new-pill-wrap">
          <button
            type="button"
            className="chat-new-pill"
            onClick={() => scrollToBottom("smooth")}
          >
            {unseenCount} new {unseenCount === 1 ? "message" : "messages"} ↓
          </button>
        </div>
      )}

      <footer className="chat-composer-wrap">
        {!canPost ? (
          <div className="account-alert account-alert--warn">
            Your account is currently restricted from posting in chat rooms.
          </div>
        ) : (
          <>
            {replyTarget && (
              <div className="chat-reply-banner">
                <div className="chat-reply-banner__text">
                  <strong>Replying to {replyTarget.author.displayName}:</strong>{" "}
                  <span>{truncatePreview(replyTarget.body)}</span>
                </div>
                <button
                  type="button"
                  className="chat-reply-banner__close"
                  onClick={() => setReplyTarget(null)}
                  aria-label="Cancel reply"
                >
                  ×
                </button>
              </div>
            )}

            {(errorMsg || liveCharWarning) && (
              <div
                className="account-alert account-alert--error chat-composer-alert"
                role="alert"
              >
                {errorMsg ?? liveCharWarning}
              </div>
            )}

            <div className="chat-composer-row">
              <div className="chat-emoji-anchor" ref={emojiPopoverRef}>
                <button
                  type="button"
                  className="chat-emoji-btn"
                  aria-label="Insert emoji"
                  aria-expanded={emojiOpen}
                  onClick={() => setEmojiOpen((prev) => !prev)}
                  title="Insert emoji"
                >
                  😊
                </button>

                {emojiOpen && (
                  <div
                    className="chat-emoji-popover"
                    role="dialog"
                    aria-label="Emoji picker"
                  >
                    <div className="chat-emoji-tabs" role="tablist">
                      {EMOJI_GROUPS.map((group, idx) => (
                        <button
                          key={group.label}
                          type="button"
                          role="tab"
                          aria-selected={emojiGroupIdx === idx}
                          className="chat-emoji-tab"
                          data-active={emojiGroupIdx === idx}
                          onClick={() => setEmojiGroupIdx(idx)}
                        >
                          {group.label}
                        </button>
                      ))}
                    </div>
                    <div className="chat-emoji-grid">
                      {EMOJI_GROUPS[emojiGroupIdx].emojis.map((emoji) => (
                        <button
                          key={`${emojiGroupIdx}-${emoji}`}
                          type="button"
                          className="chat-emoji-cell"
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

              <textarea
                ref={composerRef}
                className="chat-composer-input"
                rows={1}
                maxLength={MAX_CHAT_MESSAGE_LENGTH}
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                onKeyDown={handleComposerKeyDown}
                placeholder={`Message #${activeRoom.slug} in English… (Enter to send, Shift+Enter for new line)`}
                aria-label="Chat message"
                disabled={sending || switchingRoom}
              />

              <button
                type="button"
                className="btn btn--primary chat-send-btn"
                onClick={() => void handleSend()}
                disabled={
                  sending ||
                  switchingRoom ||
                  draft.trim().length === 0 ||
                  Boolean(liveCharWarning)
                }
              >
                {sending ? "Sending…" : "Send"}
              </button>
            </div>

            <div className="chat-composer-foot">
              <span className="account-field__hint">
                English characters &amp; emojis only · Respectful campus chat
              </span>
              {draft.length >= 750 && (
                <span
                  className={
                    charsLeft <= 50
                      ? "account-field__error"
                      : "account-field__hint"
                  }
                >
                  {charsLeft} left
                </span>
              )}
            </div>
          </>
        )}
      </footer>

      {/* Admin-only Create Room modal */}
      {isAdmin && createOpen && (
        <div
          className="chat-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-room-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !creatingRoom) {
              setCreateOpen(false);
            }
          }}
        >
          <div className="chat-modal">
            <div className="chat-modal__head">
              <h2 id="create-room-title" className="account-section-title">
                Create chat room
              </h2>
              <button
                type="button"
                className="chat-reply-banner__close"
                aria-label="Close modal"
                onClick={() => setCreateOpen(false)}
                disabled={creatingRoom}
              >
                ×
              </button>
            </div>
            <p className="account-lead">
              All signed-in students, moderators, and admins will be able to
              open and chat in this room.
            </p>

            {createRoomError && (
              <div className="account-alert account-alert--error" role="alert">
                {createRoomError}
              </div>
            )}

            <form className="account-form" onSubmit={handleCreateRoom}>
              <label className="account-field">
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
                <span className="account-field__hint">
                  URL slug preview:{" "}
                  <code>#{previewSlug || "room-slug"}</code>
                </span>
              </label>

              <label className="account-field">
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

              <label className="account-field">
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

              <div className="account-form__actions">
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
    </section>
  );
}
