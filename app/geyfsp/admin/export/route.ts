import { getAdmin } from "@/lib/admin/auth";
import { listApplications } from "@/lib/admin/data";
import { STATUS_LABEL } from "@/lib/admin/model";
import { PROGRAMME } from "@/lib/config";

/** Spreadsheet export (CSV, opens in Excel). ID numbers are left out on purpose: open the application to see one. */
export async function GET() {
  if (!(await getAdmin())) return new Response("Please sign in.", { status: 401 });
  const rows = await listApplications();

  // Stops spreadsheet apps treating a value as a formula (CSV injection).
  const cell = (v: unknown) => {
    let s = String(v ?? "");
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const date = (iso: string) =>
    new Intl.DateTimeFormat("en-ZA", { dateStyle: "short", timeStyle: "short", timeZone: "Africa/Johannesburg" }).format(new Date(iso));

  const head = ["Reference", "Submitted", "Status", "Screening score", "Applicant type", "Name", "Business name", "Email", "Phone", "Age at closing", "Gender", "City", "Housing items in place (of 9)", "Can fund running costs", "Declarations declined", "Required documents provided", "Documents verified"];
  const lines = rows.map((r) =>
    [r.reference, date(r.submittedAt), STATUS_LABEL[r.status], r.score, r.type === "business" ? "Business" : "Individual", r.name, r.businessName, r.email, r.phone, r.age, r.gender, r.city, r.housing, r.canAfford ? "Yes" : "No", r.declined, `${r.docsProvided} of ${r.docsRequired}`, r.docsVerified]
      .map(cell)
      .join(","),
  );
  const csv = "﻿" + [head.map(cell).join(","), ...lines].join("\r\n");
  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="GEYFSP-${PROGRAMME.year}-applications-${stamp}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
