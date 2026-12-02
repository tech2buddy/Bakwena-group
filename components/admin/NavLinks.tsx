"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const NAV = [
  { href: "/geyfsp/admin", label: "Overview", icon: "M3 13h8V3H3v10Zm0 8h8v-6H3v6Zm10 0h8V11h-8v10Zm0-18v6h8V3h-8Z" },
  { href: "/geyfsp/admin/applications", label: "Applications", icon: "M4 5h16M4 12h16M4 19h10" },
] as const;

function Links({ path, newCount }: { path: string; newCount: ReactNode }) {
  const active = (href: string) => (href === "/geyfsp/admin" ? path === "/geyfsp/admin" : path.startsWith(href));
  return NAV.map((n) => (
    <Link key={n.href} href={n.href} className={active(n.href) ? "on" : undefined} aria-current={active(n.href) ? "page" : undefined}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={n.icon} /></svg>
      <span>{n.label}</span>
      {n.href === "/geyfsp/admin/applications" && newCount}
    </Link>
  ));
}

function Live({ newCount }: { newCount: ReactNode }) {
  return <Links path={usePathname()} newCount={newCount} />;
}

/** Sidebar links; `static` renders them without the active state (the prerendered fallback). */
export function NavLinks({ newCount, static: isStatic }: { newCount: ReactNode; static?: boolean }) {
  return isStatic ? <Links path="" newCount={null} /> : <Live newCount={newCount} />;
}
