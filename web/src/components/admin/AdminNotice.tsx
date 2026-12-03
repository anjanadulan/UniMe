"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

const Notice = createContext<{ notify: (message: string) => void; clear: () => void; message?: string }>({
  notify: () => {}, clear: () => {},
});

export function useAdminNotice() {
  return useContext(Notice);
}

export function AdminDialogNotice() {
  const { message } = useContext(Notice);
  return <div role="status" className={message ? "admin-dialog-notice" : undefined}>{message}</div>;
}

export default function AdminNotice({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<{ message: string } | null>(null);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 6500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  return <Notice.Provider value={{ notify: (message) => setNotice({ message }), clear: () => setNotice(null), message: notice?.message }}>
    {children}
    <div role="status" className={notice ? "admin-notice" : "admin-notice-empty"}>{notice?.message}</div>
  </Notice.Provider>;
}
