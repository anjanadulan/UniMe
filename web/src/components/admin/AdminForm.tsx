"use client";

import { X } from "lucide-react";
import { startTransition, useActionState, useId, useRef, useState, type ReactNode } from "react";
import type { AdminResult } from "@/lib/admin/mutations";
import { AdminDialogNotice, useAdminNotice } from "./AdminNotice";

export type AdminAction = (state: AdminResult | null, data: FormData) => Promise<AdminResult>;

export function AdminForm({ action, children, submit = "Save", danger = false }: {
  action: AdminAction; children?: ReactNode; submit?: string; danger?: boolean;
}) {
  const { notify } = useAdminNotice();
  const [result, submitAction, pending] = useActionState(async (state: AdminResult | null, data: FormData) => {
    const next = await action(state, data);
    if (next.ok) notify(next.message);
    return next;
  }, null);
  return (
    <form className="admin-form" onSubmit={(event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      startTransition(() => submitAction(data));
    }}>
      {children}
      <div className="admin-form-footer">
        <button className={`admin-button ${danger ? "admin-button--danger" : "admin-button--primary"}`} type="submit" disabled={pending}>
          {pending ? "Saving…" : submit}
        </button>
        {result && !result.ok && <span className="admin-error" role="alert">{result.message}</span>}
      </div>
    </form>
  );
}

export function AdminDialog({ label, title, children, drawer = false }: {
  label: string; title: string; children: ReactNode; drawer?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const { clear } = useAdminNotice();
  const id = useId();
  return (
    <>
      <button type="button" className="admin-button" onClick={() => { clear(); dialog.current?.showModal(); setIsOpen(true); }}>{label}</button>
      <dialog
        ref={dialog}
        className={`admin-dialog lg-glass${drawer ? " admin-dialog--drawer" : ""}`}
        data-glass=""
        data-lg-refraction="18"
        data-lg-bezel="20"
        data-lg-blur="3"
        aria-labelledby={id}
        onClose={() => setIsOpen(false)}
        onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
        <div className="admin-dialog-inner">
          <header><h2 id={id}>{title}</h2><button type="button" className="admin-icon" aria-label="Close" onClick={() => dialog.current?.close()}><X size={19} /></button></header>
          {isOpen && <AdminDialogNotice />}
          {children}
        </div>
      </dialog>
    </>
  );
}
