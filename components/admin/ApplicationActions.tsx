"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { changeStatus, checkDocument, postNote } from "@/app/geyfsp/admin/actions";
import { STATUSES, STATUS_LABEL, type Status } from "@/lib/admin/model";
import { StatusBadge } from "./StatusBadge";

/* ───── Status: pick a new status, add an optional reason, confirm ───── */
export function StatusControl({ reference, status }: { reference: string; status: Status }) {
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState<Status | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !box.current?.contains(e.target as Node) && close();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    addEventListener("mousedown", onDown);
    addEventListener("keydown", onKey);
    return () => {
      removeEventListener("mousedown", onDown);
      removeEventListener("keydown", onKey);
    };
  }, [open]);

  function close() {
    setOpen(false);
    setTarget(null);
    setNote("");
    setError("");
  }

  function save() {
    if (!target) return;
    start(async () => {
      const r = await changeStatus(reference, target, note);
      if (r.ok) {
        close();
        setSaved(true);
        setTimeout(() => setSaved(false), 2400);
      } else setError(r.error);
    });
  }

  return (
    <div className="a-status" ref={box}>
      <span className="a-status-label">Status</span>
      <button type="button" className="a-status-btn" aria-haspopup="true" aria-expanded={open} onClick={() => (open ? close() : setOpen(true))}>
        <StatusBadge status={status} size="lg" />
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {saved && <span className="a-saved" role="status">Saved</span>}
      {open && (
        <div className="a-pop" role="dialog" aria-label="Change status">
          {!target ? (
            <ul className="a-pop-list">
              {STATUSES.map((s) => (
                <li key={s.key}>
                  <button type="button" disabled={s.key === status} onClick={() => setTarget(s.key)}>
                    <StatusBadge status={s.key} />
                    <small>{s.key === status ? "Current status" : s.hint}</small>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="a-pop-confirm">
              <p>
                Move to <b>{STATUS_LABEL[target]}</b>
              </p>
              <label className="a-field">
                <span>Reason or note (optional)</span>
                <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} autoFocus placeholder="Recorded in the activity log" />
              </label>
              {error && <p className="a-form-error" role="alert">{error}</p>}
              <div className="a-pop-actions">
                <button type="button" className="a-btn ghost sm" onClick={() => setTarget(null)} disabled={pending}>
                  Back
                </button>
                <button type="button" className="a-btn primary sm" onClick={save} disabled={pending}>
                  {pending && <span className="a-spin" aria-hidden="true" />}
                  Save status
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ───── Document verification (the PDF's "Verified by, office use only" column) ───── */
export function DocumentCheck({ reference, uploadId, verified }: { reference: string; uploadId: string; verified: boolean | null }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const set = (v: boolean) =>
    start(async () => {
      const r = await checkDocument(reference, uploadId, verified === v ? null : v);
      setError(r.ok ? "" : r.error);
    });
  return (
    <div className={`a-verify${pending ? " busy" : ""}`} role="group" aria-label="Verify document">
      <button type="button" className={verified === true ? "on ok" : undefined} aria-pressed={verified === true} onClick={() => set(true)} disabled={pending} title={verified === true ? "Verified. Click to clear" : "Mark as verified"}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
        <span>{verified === true ? "Verified" : "Verify"}</span>
      </button>
      <button type="button" className={verified === false ? "on bad" : undefined} aria-pressed={verified === false} onClick={() => set(false)} disabled={pending} title={verified === false ? "Rejected. Click to clear" : "Mark as not acceptable"}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17" /></svg>
        <span className="sr-only">{verified === false ? "Rejected" : "Reject"}</span>
      </button>
      {error && <span className="a-form-error small" role="alert">{error}</span>}
    </div>
  );
}

/* ───── Notes ───── */
export function NoteComposer({ reference }: { reference: string }) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const submit = () =>
    start(async () => {
      const r = await postNote(reference, text);
      if (r.ok) setText("");
      setError(r.ok ? "" : r.error);
    });
  return (
    <div className="a-note">
      <label className="sr-only" htmlFor="note">Add a note</label>
      <textarea
        id="note"
        rows={2}
        placeholder="Add a note for the team…"
        value={text}
        maxLength={2000}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && text.trim()) submit();
        }}
      />
      <div className="a-note-foot">
        <small>Ctrl + Enter to post</small>
        <button type="button" className="a-btn primary sm" disabled={pending || !text.trim()} onClick={submit}>
          {pending && <span className="a-spin" aria-hidden="true" />}
          Post note
        </button>
      </div>
      {error && <p className="a-form-error" role="alert">{error}</p>}
    </div>
  );
}

/* ───── ID number hidden until asked for (protects against shoulder-surfing) ───── */
export function RevealId({ value }: { value: string }) {
  const [shown, setShown] = useState(false);
  const masked = `${"•".repeat(Math.max(0, value.length - 4))}${value.slice(-4)}`;
  return (
    <span className="a-reveal">
      <span className="a-mono">{shown ? value.replace(/^(\d{6})(\d{4})(\d{3})$/, "$1 $2 $3") : masked}</span>
      <button type="button" onClick={() => setShown((s) => !s)}>{shown ? "Hide" : "Show"}</button>
    </span>
  );
}
