import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { NavLinks } from "./NavLinks";

export function Sidebar({ account, newCount }: { account: ReactNode; newCount: ReactNode }) {
  return (
    <aside className="a-side">
      <Link href="/geyfsp/admin" className="a-brand" aria-label="GEYFSP admin overview">
        <span className="a-mark" aria-hidden="true">
          <img src="/brand/geyfsp-icon.svg" alt="" width={22} height={22} />
        </span>
        <span className="a-brand-text">
          <b>GEYFSP <span>2027</span></b>
          <small>Admin console</small>
        </span>
      </Link>

      <nav className="a-nav" aria-label="Admin">
        <Suspense fallback={<NavLinks newCount={newCount} static />}>
          <NavLinks newCount={newCount} />
        </Suspense>
        <a href="/geyfsp/admin/export" className="a-nav-export">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m0 0-4-4m4 4 4-4M5 21h14" /></svg>
          <span>Export to Excel</span>
        </a>
      </nav>

      <div className="a-side-foot">
        <Link href="/geyfsp" className="a-site-link" target="_blank" rel="noopener">
          View public site <span aria-hidden="true">↗</span>
        </Link>
        {account}
      </div>
    </aside>
  );
}
