import { redirect } from "next/navigation";
import { getAdmin } from "@/lib/admin/auth";
import { listApplications } from "@/lib/admin/data";
import { initials } from "@/lib/admin/format";
import { logout } from "@/app/geyfsp/admin/actions";

/** Signed-in admin card with sign-out (reads the session, so it renders inside a Suspense boundary). */
export async function Account() {
  const admin = await getAdmin();
  if (!admin) redirect("/geyfsp/admin/login");
  return (
    <div className="a-account">
      <span className="a-avatar" aria-hidden="true">{initials(admin.name)}</span>
      <span className="a-account-text">
        <b>{admin.name}</b>
        <small>{admin.email}</small>
      </span>
      <form action={logout}>
        <button type="submit" className="a-icon-btn" aria-label="Sign out" title="Sign out">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10" /></svg>
        </button>
      </form>
    </div>
  );
}

/** Count of applications nobody has opened a review on yet. */
export async function NewCount() {
  if (!(await getAdmin())) return null;
  const n = (await listApplications()).filter((a) => a.status === "submitted").length;
  return n ? <em className="a-count" aria-label={`${n} new`}>{n}</em> : null;
}
