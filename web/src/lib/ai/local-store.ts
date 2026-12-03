import type { UIMessage } from "ai";

export type LocalAiThread = {
  id: string;
  userId: string;
  title: string;
  messages: UIMessage[];
  createdAt: string;
  updatedAt: string;
};

type LegacyMessage = {
  id?: string;
  role?: string;
  content?: string;
  parts?: UIMessage["parts"];
};

const DB_NAME = "unime-ai-chat";
const DB_VERSION = 1;
const STORE_NAME = "threads";
const LS_PREFIX = "unime-ai-threads-v1:";
const MAX_LOCAL_THREADS = 60;

/**
 * Normalizes any v1 local messages ({ role, content }) into AI SDK UIMessage ({ id, role, parts }).
 */
function normalizeStoredMessages(raw: unknown): UIMessage[] {
  if (!Array.isArray(raw)) return [];
  const out: UIMessage[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i] as LegacyMessage | null;
    if (!item || (item.role !== "user" && item.role !== "assistant")) continue;
    if (Array.isArray(item.parts) && item.parts.length > 0) {
      out.push({
        id: typeof item.id === "string" ? item.id : `msg-${i}`,
        role: item.role,
        parts: item.parts,
      });
    } else if (typeof item.content === "string" && item.content.length > 0) {
      out.push({
        id: typeof item.id === "string" ? item.id : `msg-${i}`,
        role: item.role,
        parts: [{ type: "text", text: item.content }],
      });
    }
  }
  return out;
}

function normalizeStoredThread(raw: unknown): LocalAiThread | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.id !== "string" || typeof obj.userId !== "string") return null;
  return {
    id: obj.id,
    userId: obj.userId,
    title: typeof obj.title === "string" ? obj.title : "New chat",
    messages: normalizeStoredMessages(obj.messages),
    createdAt:
      typeof obj.createdAt === "string"
        ? obj.createdAt
        : new Date().toISOString(),
    updatedAt:
      typeof obj.updatedAt === "string"
        ? obj.updatedAt
        : new Date().toISOString(),
  };
}

function openAiDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
          store.createIndex("by_user", "userId", { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function readLocalStorageFallback(userId: string): LocalAiThread[] {
  try {
    const raw = window.localStorage.getItem(`${LS_PREFIX}${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(normalizeStoredThread)
      .filter((t): t is LocalAiThread => t !== null);
  } catch {
    return [];
  }
}

function writeLocalStorageFallback(userId: string, threads: LocalAiThread[]) {
  try {
    window.localStorage.setItem(
      `${LS_PREFIX}${userId}`,
      JSON.stringify(threads.slice(0, MAX_LOCAL_THREADS))
    );
  } catch {
    /* quota or private browsing restriction */
  }
}

function sortThreadsDesc(threads: LocalAiThread[]): LocalAiThread[] {
  return [...threads].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export function deriveThreadTitle(firstPrompt: string): string {
  const clean = firstPrompt.replace(/\s+/g, " ").trim();
  if (!clean) return "New chat";
  if (clean.length <= 46) return clean;
  return `${clean.slice(0, 45)}…`;
}

export async function loadUserAiThreads(
  userId: string
): Promise<LocalAiThread[]> {
  const db = await openAiDb();
  if (!db) {
    return sortThreadsDesc(readLocalStorageFallback(userId));
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const index = store.index("by_user");
      const req = index.getAll(userId);
      req.onsuccess = () => {
        const rows = Array.isArray(req.result)
          ? req.result
              .map(normalizeStoredThread)
              .filter((t): t is LocalAiThread => t !== null)
          : [];
        db.close();
        resolve(sortThreadsDesc(rows));
      };
      req.onerror = () => {
        db.close();
        resolve(sortThreadsDesc(readLocalStorageFallback(userId)));
      };
    } catch {
      db.close();
      resolve(sortThreadsDesc(readLocalStorageFallback(userId)));
    }
  });
}

export async function saveUserAiThread(thread: LocalAiThread): Promise<void> {
  const db = await openAiDb();
  if (!db) {
    const existing = readLocalStorageFallback(thread.userId).filter(
      (t) => t.id !== thread.id
    );
    writeLocalStorageFallback(
      thread.userId,
      sortThreadsDesc([thread, ...existing])
    );
    return;
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.put(thread);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function deleteUserAiThread(
  userId: string,
  threadId: string
): Promise<void> {
  const db = await openAiDb();
  if (!db) {
    const remaining = readLocalStorageFallback(userId).filter(
      (t) => t.id !== threadId
    );
    writeLocalStorageFallback(userId, remaining);
    return;
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(threadId);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function clearAllUserAiThreads(userId: string): Promise<void> {
  const db = await openAiDb();
  if (!db) {
    try {
      window.localStorage.removeItem(`${LS_PREFIX}${userId}`);
    } catch {
      /* ignore */
    }
    return;
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const index = store.index("by_user");
      const req = index.getAllKeys(userId);
      req.onsuccess = () => {
        const keys = Array.isArray(req.result) ? req.result : [];
        for (const key of keys) {
          store.delete(key);
        }
      };
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}
