import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/auth";
import { listApplications } from "@/lib/admin/data";
import { ApplicationsTable } from "@/components/admin/ApplicationsTable";

export const metadata: Metadata = { title: "Applications" };

export default function ApplicationsPage() {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Applications />
    </Suspense>
  );
}

async function Applications() {
  await requireAdmin();
  const apps = await listApplications();
  return <ApplicationsTable apps={apps} now={new Date().getTime()} />;
}

function ListSkeleton() {
  return (
    <div className="a-page" aria-busy="true" aria-label="Loading applications">
      <header className="a-head">
        <div>
          <span className="skel line h1 w40" />
          <span className="skel line w50" />
        </div>
      </header>
      <div className="a-card skel-card tall" />
    </div>
  );
}
