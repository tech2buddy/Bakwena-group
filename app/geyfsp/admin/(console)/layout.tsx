import type { Metadata } from "next";
import { Suspense } from "react";
import { Sidebar } from "@/components/admin/Sidebar";
import { Account, NewCount } from "@/components/admin/Account";
import "../admin.css";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · GEYFSP Admin" },
  robots: { index: false, follow: false },
};

export default function ConsoleLayout({ children }: LayoutProps<"/geyfsp/admin">) {
  return (
    <div className="a-shell">
      <Sidebar
        account={
          <Suspense fallback={<div className="a-account skel" />}>
            <Account />
          </Suspense>
        }
        newCount={
          <Suspense fallback={null}>
            <NewCount />
          </Suspense>
        }
      />
      <main id="main" className="a-main">
        {children}
      </main>
    </div>
  );
}
