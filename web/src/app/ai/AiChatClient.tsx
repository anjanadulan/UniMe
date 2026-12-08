"use client";

import { useChat } from "@ai-sdk/react";
import {
  DefaultChatTransport,
  isReasoningUIPart,
  isTextUIPart,
  type UIMessage,
} from "ai";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ProfileMenu from "@/components/ProfileMenu";
import AiThinkingSteps from "@/components/ai-elements/AiThinkingSteps";
import { MessageResponse } from "@/components/ai-elements/MessageResponse";
import Shimmer from "@/components/ai-elements/Shimmer";
import { Suggestion, Suggestions } from "@/components/ai-elements/Suggestions";
import Brand from "@/components/Brand";
import StudentAvatar from "@/components/StudentAvatar";
import {
  clearAllUserAiThreads,
  deleteUserAiThread,
  deriveThreadTitle,
  loadUserAiThreads,
  saveUserAiThread,
  type LocalAiThread,
} from "@/lib/ai/local-store";
import { containsBlockedWords, normalizeChatInput } from "@/lib/chat/moderation";

type AiChatClientProps = {
  currentUser: {
    userId: string;
    displayName: string;
    handle: string | null;
    avatarUrl: string | null;
    avatarSeed: string;
    role: "student" | "moderator" | "admin";
    accountStatus: "active" | "restricted" | "suspended" | "deleted";
  };
  aiConfigured: boolean;
  dailyLimit: number;
};

const MAX_PROMPT_CHARS = 2000;

const STARTER_PROMPTS = [
  "Compare merge sort vs quicksort time & space complexity in a table",
  "Help me write an ESP32 Wi-Fi + DHT22 sensor sketch in Arduino C++",
  "Give me 5 viva questions and concise answers on OOP polymorphism",
  "Best lightweight Linux setup and dev tools for university CS students",
];

const FOLLOWUP_SUGGESTIONS = [
  "Explain simpler",
  "Show a code example",
  "Give 3 viva questions on this",
  "Summarize as study notes",
];

function createId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function getMessageText(message: UIMessage): string {
  return message.parts
    .filter(isTextUIPart)
    .map((p) => p.text)
    .join("\n");
}

function getMessageReasoning(message: UIMessage): {
  text: string;
  isStreaming: boolean;
} {
  const parts = message.parts.filter(isReasoningUIPart);
  if (parts.length === 0) return { text: "", isStreaming: false };
  return {
    text: parts.map((p) => p.text).join("\n"),
    isStreaming: parts.some((p) => p.state === "streaming"),
  };
}

function extractReadableError(err: Error | undefined): string | null {
  if (!err?.message) return null;
  try {
    const parsed = JSON.parse(err.message) as { error?: string };
    if (typeof parsed?.error === "string" && parsed.error.trim()) {
      return parsed.error;
    }
  } catch {
    /* plain string error */
  }
  return err.message;
}

export default function AiChatClient({
  currentUser,
  aiConfigured,
  dailyLimit,
}: AiChatClientProps) {
  const [threads, setThreads] = useState<LocalAiThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string>(() => createId());
  const [hydrated, setHydrated] = useState(false);

  const [draft, setDraft] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [mode, setMode] = useState<"smart" | "fast">("smart");

  const [railCollapsed, setRailCollapsed] = useState(false);
  const [mobileRailOpen, setMobileRailOpen] = useState(false);
  const [threadQuery, setThreadQuery] = useState("");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const [remaining, setRemaining] = useState<number>(dailyLimit);
  const [limit, setLimit] = useState<number>(dailyLimit);
  const [showJump, setShowJump] = useState(false);

  const listRef = useRef<HTMLDivElement | null>(null);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const nearBottomRef = useRef(true);
  const modeRef = useRef<"smart" | "fast">("smart");
  const activeThreadIdRef = useRef<string>(activeThreadId);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    activeThreadIdRef.current = activeThreadId;
  }, [activeThreadId]);

  const canPost = currentUser.accountStatus === "active" && aiConfigured;

  // Custom AI SDK v7 DefaultChatTransport to pass model mode & capture quota headers
  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/ai/chat",
        body: () => ({ mode: modeRef.current }),
        fetch: async (input, init) => {
          const res = await fetch(input, init);
          const remHeader = res.headers.get("X-AI-Remaining");
          const limHeader = res.headers.get("X-AI-Limit");
          if (remHeader !== null && !Number.isNaN(Number(remHeader))) {
            setRemaining(Number(remHeader));
          }
          if (limHeader !== null && !Number.isNaN(Number(limHeader))) {
            setLimit(Number(limHeader));
          }
          return res;
        },
      }),
    []
  );

  const persistThreadMessages = useCallback(
    async (threadId: string, nextMessages: UIMessage[]) => {
      if (nextMessages.length === 0) return;
      const firstUser = nextMessages.find((m) => m.role === "user");
      const title = firstUser
        ? deriveThreadTitle(getMessageText(firstUser))
        : "New chat";
      const nowIso = new Date().toISOString();

      let savedThread: LocalAiThread | null = null;
      setThreads((prev) => {
        const existing = prev.find((t) => t.id === threadId);
        const updated: LocalAiThread = {
          id: threadId,
          userId: currentUser.userId,
          title: existing?.title && existing.title !== "New chat" ? existing.title : title,
          messages: nextMessages,
          createdAt: existing?.createdAt ?? nowIso,
          updatedAt: nowIso,
        };
        savedThread = updated;
        const rest = prev.filter((t) => t.id !== threadId);
        return [updated, ...rest];
      });

      if (savedThread) {
        await saveUserAiThread(savedThread);
      }
    },
    [currentUser.userId]
  );

  const {
    messages,
    setMessages,
    sendMessage,
    regenerate,
    stop,
    status,
    error,
    clearError,
  } = useChat({
    id: activeThreadId,
    transport,
    onFinish: ({ messages: finalMessages }) => {
      void persistThreadMessages(activeThreadIdRef.current, finalMessages);
    },
  });

  const isStreaming = status === "streaming";
  const isSubmitted = status === "submitted";
  const isBusy = isStreaming || isSubmitted;

  const activeThreadMeta = useMemo(
    () => threads.find((t) => t.id === activeThreadId) ?? null,
    [threads, activeThreadId]
  );

  const filteredThreads = useMemo(() => {
    const q = threadQuery.trim().toLowerCase();
    if (!q) return threads;
    return threads.filter((t) => t.title.toLowerCase().includes(q));
  }, [threads, threadQuery]);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "auto") => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
    nearBottomRef.current = true;
    setShowJump(false);
  }, []);

  // Load saved local threads from browser IndexedDB (0 Neon storage)
  useEffect(() => {
    let active = true;
    void loadUserAiThreads(currentUser.userId).then((loaded) => {
      if (!active) return;
      setThreads(loaded);
      if (loaded[0]) {
        setActiveThreadId(loaded[0].id);
        activeThreadIdRef.current = loaded[0].id;
        setMessages(loaded[0].messages);
      }
      setHydrated(true);
      requestAnimationFrame(() => scrollToBottom("auto"));
    });
    return () => {
      active = false;
    };
  }, [currentUser.userId, setMessages, scrollToBottom]);

  // Fetch initial daily quota from signed HTTP-only cookie
  useEffect(() => {
    let active = true;
    void fetch("/api/ai/chat", { cache: "no-store" })
      .then(
        (res) =>
          (res.ok ? res.json() : null) as Promise<{
            ok?: boolean;
            remaining?: number;
            limit?: number;
          } | null>
      )
      .then((data) => {
          if (!active || !data?.ok) return;
          if (typeof data.remaining === "number") setRemaining(data.remaining);
          if (typeof data.limit === "number") setLimit(data.limit);
        }
      )
      .catch(() => {
        /* ignore */
      });
    return () => {
      active = false;
    };
  }, []);

  // Keep stick-to-bottom while streaming only if user hasn't scrolled up
  useEffect(() => {
    if (nearBottomRef.current && messages.length > 0) {
      requestAnimationFrame(() => scrollToBottom("auto"));
    }
  }, [messages, status, scrollToBottom]);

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

  useEffect(() => {
    const el = composerRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [draft]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && mobileRailOpen) {
        setMobileRailOpen(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [mobileRailOpen]);

  const handleScroll = useCallback(() => {
    const el = listRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const isNear = distanceFromBottom < 96;
    nearBottomRef.current = isNear;
    setShowJump(!isNear);
  }, []);

  const startNewChat = () => {
    if (isBusy) stop();
    const freshId = createId();
    setActiveThreadId(freshId);
    activeThreadIdRef.current = freshId;
    setMessages([]);
    clearError();
    setLocalError(null);
    setMobileRailOpen(false);
    composerRef.current?.focus();
  };

  const selectThread = (thread: LocalAiThread) => {
    if (isBusy) stop();
    setActiveThreadId(thread.id);
    activeThreadIdRef.current = thread.id;
    setMessages(thread.messages);
    clearError();
    setLocalError(null);
    setMobileRailOpen(false);
    nearBottomRef.current = true;
    requestAnimationFrame(() => scrollToBottom("auto"));
  };

  const handleDeleteThread = async (threadId: string) => {
    if (isBusy && activeThreadId === threadId) stop();
    setThreads((prev) => {
      const next = prev.filter((t) => t.id !== threadId);
      if (activeThreadId === threadId) {
        if (next[0]) {
          setActiveThreadId(next[0].id);
          activeThreadIdRef.current = next[0].id;
          setMessages(next[0].messages);
        } else {
          const freshId = createId();
          setActiveThreadId(freshId);
          activeThreadIdRef.current = freshId;
          setMessages([]);
        }
      }
      return next;
    });
    await deleteUserAiThread(currentUser.userId, threadId);
  };

  const handleClearAll = async () => {
    if (isBusy) stop();
    setThreads([]);
    const freshId = createId();
    setActiveThreadId(freshId);
    activeThreadIdRef.current = freshId;
    setMessages([]);
    setConfirmClearAll(false);
    await clearAllUserAiThreads(currentUser.userId);
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((cur) => (cur === id ? null : cur));
      }, 1500);
    } catch {
      /* clipboard unavailable */
    }
  };

  const handleSend = async (promptOverride?: string) => {
    if (!canPost || isBusy) return;

    const raw = promptOverride ?? draft;
    const cleaned = normalizeChatInput(raw);
    if (!cleaned) return;

    if (cleaned.length > MAX_PROMPT_CHARS) {
      setLocalError(`Prompt must be ${MAX_PROMPT_CHARS} characters or fewer.`);
      return;
    }

    if (containsBlockedWords(cleaned)) {
      setLocalError(
        "Message contains blocked language. Please keep prompts respectful."
      );
      return;
    }

    clearError();
    setLocalError(null);
    setDraft("");
    nearBottomRef.current = true;

    await sendMessage({ text: cleaned });
  };

  const handleComposerKeyDown = (
    event: React.KeyboardEvent<HTMLTextAreaElement>
  ) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void handleSend();
    }
  };

  const displayError = localError ?? extractReadableError(error);
  const charsLeft = MAX_PROMPT_CHARS - draft.length;
  const canSubmit = canPost && !isBusy && draft.trim().length > 0;
  const lastAssistantMsg = [...messages]
    .reverse()
    .find((m) => m.role === "assistant");

  return (
    <div className="eb-app">
      {/* Same native UniMe site-header */}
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

        {/* Left Local Threads Sidebar */}
        <aside
          className="eb-rail"
          data-collapsed={railCollapsed ? "true" : "false"}
          data-mobile-open={mobileRailOpen ? "true" : "false"}
          aria-label="Local AI chat threads"
        >
          <div className="eb-rail-head">
            <p className="eb-rail-eyebrow">UniMe AI</p>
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
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <rect x="3.5" y="4.5" width="17" height="15" rx="3" stroke="currentColor" strokeWidth="1.6" />
                <path d="M9.5 4.5v15" stroke="currentColor" strokeWidth="1.6" />
              </svg>
            </button>
          </div>

          <div className="eb-rail-actions">
            <button
              type="button"
              className="eb-new-room-btn"
              onClick={startNewChat}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M12 5v14M5 12h14"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
              <span>New chat</span>
            </button>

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
                value={threadQuery}
                onChange={(e) => setThreadQuery(e.target.value)}
                placeholder="Find a chat…"
                aria-label="Find a local AI chat"
              />
              {threadQuery && (
                <button
                  type="button"
                  className="eb-find-clear"
                  onClick={() => setThreadQuery("")}
                  aria-label="Clear search"
                >
                  ×
                </button>
              )}
            </div>
          </div>

          <div className="eb-rail-scroll">
            <p className="eb-grp-label">
              <span>Local chats</span>
              <span>{threads.length}</span>
            </p>
            <div className="eb-rooms">
              {!hydrated ? (
                <p className="eb-rooms-empty">Loading local chats…</p>
              ) : filteredThreads.length === 0 ? (
                <p className="eb-rooms-empty">
                  {threadQuery
                    ? `No chats match “${threadQuery}”`
                    : "No chats saved on this device yet."}
                </p>
              ) : (
                filteredThreads.map((t) => {
                  const isActive = t.id === activeThreadId;
                  return (
                    <div
                      key={t.id}
                      className="ai-thread-row"
                      data-active={isActive ? "true" : "false"}
                    >
                      <button
                        type="button"
                        className="ai-thread-select"
                        onClick={() => selectThread(t)}
                      >
                        <span className="eb-room-link__name">{t.title}</span>
                      </button>
                      <button
                        type="button"
                        className="ai-thread-del"
                        aria-label={`Delete chat ${t.title}`}
                        title="Delete local chat"
                        onClick={() => void handleDeleteThread(t.id)}
                      >
                        ×
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="ai-local-storage-bar">
            <span className="ai-local-badge">
              Stored on this browser only · 0 DB storage
            </span>
            {threads.length > 0 && (
              confirmClearAll ? (
                <div className="ai-clear-confirm">
                  <button
                    type="button"
                    className="ai-clear-btn ai-clear-btn--danger"
                    onClick={() => void handleClearAll()}
                  >
                    Confirm clear
                  </button>
                  <button
                    type="button"
                    className="ai-clear-btn"
                    onClick={() => setConfirmClearAll(false)}
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="ai-clear-btn"
                  onClick={() => setConfirmClearAll(true)}
                >
                  Clear all local chats
                </button>
              )
            )}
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

        {/* Main AI Conversation Pane */}
        <main className="eb-pane" aria-label="UniMe AI assistant">
          <div className="eb-room-bar">
            <button
              type="button"
              className="eb-icon-btn eb-mobile-menu-btn"
              onClick={() => setMobileRailOpen((prev) => !prev)}
              aria-label="Open local chats sidebar"
              title="Chats"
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
                title="Show chats"
              >
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <rect x="3.5" y="4.5" width="17" height="15" rx="3" stroke="currentColor" strokeWidth="1.6" />
                  <path d="M9.5 4.5v15" stroke="currentColor" strokeWidth="1.6" />
                </svg>
              </button>
            )}

            <div className="eb-title-wrap">
              <h1 className="eb-title">
                {activeThreadMeta ? activeThreadMeta.title : "UniMe AI"}
              </h1>
              <span className="eb-live-pill" data-state="live">
                <span className="eb-live-dot" aria-hidden="true" />
                {mode === "smart" ? "2.5 Flash" : "2.5 Flash Lite"}
              </span>
            </div>

            <div className="eb-top-right">
              <span
                className="eb-menu-chip"
                title="Daily AI prompts remaining (resets at UTC midnight)"
              >
                {remaining}/{limit} left today
              </span>
            </div>
          </div>

          {/* Conversation Stream */}
          <div
            ref={listRef}
            className="eb-stream"
            onScroll={handleScroll}
            role="log"
            aria-live="polite"
          >
            <div className="eb-col">
              {messages.length === 0 ? (
                <div className="eb-empty">
                  <p className="eb-empty__title">Ask UniMe AI ✨</p>
                  <p className="eb-empty__sub">
                    Strictly for university study, coding, IoT, PC setup, and
                    UniMe help. Off-topic requests are declined. Threads stay in
                    this browser only (0 DB storage).
                  </p>

                  {!aiConfigured ? (
                    <div className="eb-inline-alert" style={{ marginTop: 12 }}>
                      UniMe AI is not configured yet (GEMINI_API_KEY missing).
                    </div>
                  ) : (
                    <Suggestions>
                      {STARTER_PROMPTS.map((prompt) => (
                        <Suggestion
                          key={prompt}
                          suggestion={prompt}
                          disabled={!canPost || isBusy}
                          onClick={(s) => void handleSend(s)}
                        />
                      ))}
                    </Suggestions>
                  )}
                </div>
              ) : (
                <>
                  {messages.map((msg, idx) => {
                    const isOwn = msg.role === "user";
                    const text = getMessageText(msg);
                    const reasoning = getMessageReasoning(msg);
                    const isLastMessage = idx === messages.length - 1;
                    const isMsgStreaming = isLastMessage && isStreaming;

                    return (
                      <div key={msg.id} className="eb-turn-group">
                        {isOwn ? (
                          <article className="eb-me-wrap">
                            <div className="eb-bubble">{text}</div>
                            <div className="eb-me-meta">
                              <span className="eb-me-actions">
                                <button
                                  type="button"
                                  className="eb-tool-btn"
                                  aria-label="Copy prompt"
                                  title="Copy"
                                  onClick={() => void handleCopy(msg.id, text)}
                                >
                                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                    <rect x="9" y="9" width="11" height="11" rx="2" stroke="currentColor" strokeWidth="1.6" />
                                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" stroke="currentColor" strokeWidth="1.6" />
                                  </svg>
                                </button>
                                {copiedId === msg.id && (
                                  <span className="eb-copied-tag">Copied</span>
                                )}
                              </span>
                            </div>
                          </article>
                        ) : (
                          <article className="eb-peer-wrap">
                            <div className="eb-peer-head">
                              <span className="ai-bot-avatar" aria-hidden="true">
                                AI
                              </span>
                              <span className="eb-peer-author">UniMe AI</span>
                              <span className="eb-pill eb-pill--verified">
                                Gemini
                              </span>
                            </div>

                            <div className="eb-peer-bubble ai-assistant-bubble">
                              {(reasoning.text ||
                                reasoning.isStreaming ||
                                (isMsgStreaming && !text)) && (
                                <AiThinkingSteps
                                  reasoningText={reasoning.text}
                                  isStreaming={
                                    isMsgStreaming &&
                                    (reasoning.isStreaming || !text)
                                  }
                                  hasFinalAnswer={Boolean(text)}
                                />
                              )}

                              {text ? (
                                <MessageResponse content={text} />
                              ) : !reasoning.text && !isMsgStreaming ? (
                                <Shimmer>Thinking through your question…</Shimmer>
                              ) : null}
                            </div>

                            {text && !isMsgStreaming && (
                              <div className="eb-tools-row">
                                <button
                                  type="button"
                                  className="eb-tool-btn"
                                  aria-label="Copy response"
                                  title="Copy markdown"
                                  onClick={() => void handleCopy(msg.id, text)}
                                >
                                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                    <rect x="9" y="9" width="11" height="11" rx="2" stroke="currentColor" strokeWidth="1.6" />
                                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" stroke="currentColor" strokeWidth="1.6" />
                                  </svg>
                                </button>

                                {lastAssistantMsg?.id === msg.id && canPost && (
                                  <button
                                    type="button"
                                    className="eb-tool-btn"
                                    aria-label="Regenerate response"
                                    title="Regenerate"
                                    disabled={isBusy}
                                    onClick={() => {
                                      clearError();
                                      setLocalError(null);
                                      void regenerate();
                                    }}
                                  >
                                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                      <path
                                        d="M21 12a9 9 0 1 1-2.64-6.36L21 8m0-5v5h-5"
                                        stroke="currentColor"
                                        strokeWidth="1.6"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                      />
                                    </svg>
                                  </button>
                                )}

                                {copiedId === msg.id && (
                                  <span className="eb-copied-tag">Copied</span>
                                )}
                              </div>
                            )}
                          </article>
                        )}
                      </div>
                    );
                  })}

                  {isSubmitted &&
                    messages[messages.length - 1]?.role === "user" && (
                      <div className="eb-turn-group">
                        <article className="eb-peer-wrap">
                          <div className="eb-peer-head">
                            <span className="ai-bot-avatar" aria-hidden="true">
                              AI
                            </span>
                            <span className="eb-peer-author">UniMe AI</span>
                          </div>
                          <div className="eb-peer-bubble ai-assistant-bubble">
                            <AiThinkingSteps
                              reasoningText=""
                              isStreaming={false}
                              isWaitingFirstToken
                            />
                          </div>
                        </article>
                      </div>
                    )}
                </>
              )}
            </div>
          </div>

          {/* Bottom PromptInput Dock */}
          <footer className="eb-dock">
            <div className="eb-dock-inner">
              {showJump && (
                <button
                  type="button"
                  className="eb-jump"
                  onClick={() => scrollToBottom("smooth")}
                  aria-label="Scroll to latest message"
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
                </button>
              )}

              {messages.length > 0 && !isBusy && canPost && (
                <Suggestions compact>
                  {FOLLOWUP_SUGGESTIONS.map((item) => (
                    <Suggestion
                      key={item}
                      suggestion={item}
                      compact
                      onClick={(s) => void handleSend(s)}
                    />
                  ))}
                </Suggestions>
              )}

              {!canPost ? (
                <div className="eb-restricted-note">
                  {!aiConfigured
                    ? "UniMe AI is currently unavailable."
                    : "Your account is currently restricted from using UniMe AI."}
                </div>
              ) : (
                <div className="eb-composer">
                  {displayError && (
                    <div className="eb-inline-alert" role="alert">
                      {displayError}
                    </div>
                  )}

                  <textarea
                    ref={composerRef}
                    className="eb-composer-field"
                    rows={1}
                    enterKeyHint="send"
                    maxLength={MAX_PROMPT_CHARS}
                    value={draft}
                    onChange={(e) => {
                      setDraft(e.target.value);
                      if (localError) setLocalError(null);
                      if (error) clearError();
                    }}
                    onKeyDown={handleComposerKeyDown}
                    placeholder="Ask UniMe AI about coding, IoT, coursework, or UniMe…"
                    aria-label="Prompt for UniMe AI"
                    disabled={isBusy}
                  />

                  <div className="eb-composer-bar">
                    <div
                      className="aie-mode-toggle"
                      role="group"
                      aria-label="AI model speed and reasoning mode"
                    >
                      <button
                        type="button"
                        className="aie-mode-btn"
                        data-active={mode === "smart" ? "true" : "false"}
                        onClick={() => setMode("smart")}
                        title="Gemini 2.5 Flash with collapsible reasoning"
                      >
                        Smart
                      </button>
                      <button
                        type="button"
                        className="aie-mode-btn"
                        data-active={mode === "fast" ? "true" : "false"}
                        onClick={() => setMode("fast")}
                        title="Gemini 2.5 Flash Lite for instant answers"
                      >
                        Fast
                      </button>
                    </div>

                    <span className="eb-chip-hint">
                      <span>Study, tech &amp; UniMe only</span>
                    </span>

                    <div className="eb-composer-tail">
                      {draft.length >= 1500 && (
                        <span
                          className={`eb-chars-left${
                            charsLeft <= 100 ? " eb-chars-left--warn" : ""
                          }`}
                        >
                          {charsLeft}
                        </span>
                      )}

                      {isBusy ? (
                        <button
                          type="button"
                          className="eb-send-cta"
                          data-ready="true"
                          onClick={() => stop()}
                          aria-label="Stop generating"
                          title="Stop"
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                            <rect x="6" y="6" width="12" height="12" rx="2" />
                          </svg>
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="eb-send-cta"
                          data-ready={canSubmit ? "true" : "false"}
                          onClick={() => void handleSend()}
                          disabled={!canSubmit}
                          aria-label="Send prompt"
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
                      )}
                    </div>
                  </div>
                </div>
              )}

              <p className="eb-fineprint">
                Study, tech &amp; UniMe questions only · Verify important
                details · History lives in this browser only.
              </p>
            </div>
          </footer>
        </main>
      </div>
    </div>
  );
}
