"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { STATUSES, isStatus, type ApplicationSummary, type Status } from "@/lib/admin/model";
import { fmtDate, initials, timeAgo } from "@/lib/admin/format";
import { ScorePill } from "./Charts";
import { StatusBadge } from "./StatusBadge";

type Sort = "new" | "old" | "score" | "name";
const SORTS: { key: Sort; label: string }[] = [
  { key: "new", label: "Newest first" },
  { key: "old", label: "Oldest first" },
  { key: "score", label: "Highest score" },
  { key: "name", label: "Name A to Z" },
];
const PAGE = 60;

export function ApplicationsTable({ apps, now }: { apps: ApplicationSummary[]; now: number }) {
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [status, setStatus] = useState<Status | "all">(isStatus(params.get("status")) ? (params.get("status") as Status) : "all");
  const [type, setType] = useState(params.get("type") === "business" || params.get("type") === "individual" ? params.get("type")! : "all");
  const [sort, setSort] = useState<Sort>((SORTS.find((s) => s.key === params.get("sort"))?.key as Sort) ?? "new");
  const [limit, setLimit] = useState(PAGE);
  const search = useRef<HTMLInputElement>(null);
  const query = useDeferredValue(q);

  // Keep filters in the address bar, so Back from an application returns to the same view.
  useEffect(() => {
    const u = new URLSearchParams();
    if (query) u.set("q", query);
    if (status !== "all") u.set("status", status);
    if (type !== "all") u.set("type", type);
    if (sort !== "new") u.set("sort", sort);
    const s = u.toString();
    window.history.replaceState(null, "", s ? `?${s}` : location.pathname);
  }, [query, status, type, sort]);

  // Press "/" to search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(t.tagName)) {
        e.preventDefault();
        search.current?.focus();
      }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  const byType = useMemo(() => apps.filter((a) => type === "all" || a.type === type), [apps, type]);
  const counts = useMemo(() => {
    const c: Record<string, number> = { all: byType.length };
    for (const a of byType) c[a.status] = (c[a.status] ?? 0) + 1;
    return c;
  }, [byType]);

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const list = byType.filter(
      (a) =>
        (status === "all" || a.status === status) &&
        (!needle ||
          [a.name, a.reference, a.email, a.city, a.businessName, a.phone].some((f) => f.toLowerCase().includes(needle))),
    );
    const cmp: Record<Sort, (x: ApplicationSummary, y: ApplicationSummary) => number> = {
      new: (x, y) => y.submittedAt.localeCompare(x.submittedAt),
      old: (x, y) => x.submittedAt.localeCompare(y.submittedAt),
      score: (x, y) => y.score - x.score || y.submittedAt.localeCompare(x.submittedAt),
      name: (x, y) => x.name.localeCompare(y.name),
    };
    return list.sort(cmp[sort]);
  }, [byType, status, query, sort]);

  const filtered = q || status !== "all" || type !== "all";

  return (
    <div className="a-page">
      <header className="a-head">
        <div>
          <h1>Applications</h1>
          <p className="a-sub">
            {apps.length} received. Open one to review documents, change its status or add a note.
          </p>
        </div>
        <div className="a-head-actions">
          <a className="a-btn ghost" href="/geyfsp/admin/export">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m0 0-4-4m4 4 4-4M5 21h14" /></svg>
            Export to Excel
          </a>
        </div>
      </header>

      <div className="a-tabs" role="tablist" aria-label="Filter by status">
        {[{ key: "all", label: "All" } as const, ...STATUSES].map((s) => (
          <button
            key={s.key}
            role="tab"
            aria-selected={status === s.key}
            className={status === s.key ? "on" : undefined}
            onClick={() => {
              setStatus(s.key);
              setLimit(PAGE);
            }}
          >
            {s.label}
            <em>{counts[s.key] ?? 0}</em>
          </button>
        ))}
      </div>

      <div className="a-toolbar">
        <label className="a-search">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <span className="sr-only">Search applications</span>
          <input
            ref={search}
            type="search"
            placeholder="Search name, reference, email, area"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setLimit(PAGE);
            }}
          />
          <kbd aria-hidden="true">/</kbd>
        </label>
        <label className="a-select">
          <span className="sr-only">Applicant type</span>
          <select value={type} onChange={(e) => setType(e.target.value)}>
            <option value="all">All applicants</option>
            <option value="individual">Individuals</option>
            <option value="business">Businesses</option>
          </select>
        </label>
        <label className="a-select">
          <span className="sr-only">Sort</span>
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            {SORTS.map((s) => (
              <option key={s.key} value={s.key}>{s.label}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="a-table" role="table" aria-label="Applications" aria-rowcount={rows.length}>
        <div className="a-tr a-thead" role="row">
          <span role="columnheader">Applicant</span>
          <span role="columnheader">Reference</span>
          <span role="columnheader">Area</span>
          <span role="columnheader" className="num">Age</span>
          <span role="columnheader">Score</span>
          <span role="columnheader">Documents</span>
          <span role="columnheader">Status</span>
          <span role="columnheader">Submitted</span>
        </div>
        {rows.slice(0, limit).map((a) => (
          <Link key={a.reference} href={`/geyfsp/admin/applications/${a.reference}`} className="a-tr" role="row">
            <span role="cell" className="a-who">
              <span className="a-avatar sm" aria-hidden="true">{initials(a.name)}</span>
              <span>
                <b>{a.name}</b>
                <small>{a.type === "business" ? a.businessName || "Business" : "Individual"}</small>
              </span>
            </span>
            <span role="cell" className="a-mono">{a.reference}</span>
            <span role="cell" className="a-area">{a.city || "—"}</span>
            <span role="cell" className="num">{a.age}</span>
            <span role="cell"><ScorePill score={a.score} /></span>
            <span role="cell" className="a-docs">
              <span className={a.docsProvided < a.docsRequired ? "warn" : undefined}>
                {a.docsProvided}/{a.docsRequired}
              </span>
              {a.docsVerified > 0 && <small>{a.docsVerified} verified</small>}
            </span>
            <span role="cell"><StatusBadge status={a.status} /></span>
            <span role="cell" className="a-when" title={fmtDate(a.submittedAt)}>{timeAgo(a.submittedAt, now)}</span>
          </Link>
        ))}
        {rows.length === 0 && (
          <div className="a-empty big">
            <b>No applications match.</b>
            {filtered && (
              <button
                className="a-btn ghost sm"
                onClick={() => {
                  setQ("");
                  setStatus("all");
                  setType("all");
                }}
              >
                Clear filters
              </button>
            )}
          </div>
        )}
      </div>
      {rows.length > limit && (
        <div className="a-more">
          <button className="a-btn ghost" onClick={() => setLimit((l) => l + PAGE)}>
            Show more ({rows.length - limit} left)
          </button>
        </div>
      )}
      <p className="a-footnote">Showing {Math.min(rows.length, limit)} of {rows.length}. Press / to search.</p>
    </div>
  );
}
