import { readFile } from "node:fs/promises";
import { getAdmin } from "@/lib/admin/auth";
import { documentSource } from "@/lib/admin/data";

/** Streams one applicant document to a signed-in admin. Files are never public. */
export async function GET(_req: Request, ctx: RouteContext<"/geyfsp/admin/documents/[id]">) {
  if (!(await getAdmin())) return new Response("Please sign in.", { status: 401 });
  const { id } = await ctx.params;
  const src = await documentSource(id);
  if (!src) return new Response("Document not found.", { status: 404 });

  const headers = new Headers({
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
  });

  if (src.kind === "url") {
    const upstream = await fetch(src.url);
    if (!upstream.ok || !upstream.body) return new Response("Document unavailable.", { status: 502 });
    headers.set("Content-Type", upstream.headers.get("Content-Type") ?? "application/octet-stream");
    headers.set("Content-Disposition", "inline");
    return new Response(upstream.body, { headers });
  }

  const bytes = await readFile(src.file);
  const safeName = src.name.replace(/[^\w.\- ]+/g, "_").slice(0, 120) || "document";
  headers.set("Content-Type", src.contentType);
  headers.set("Content-Disposition", `inline; filename="${safeName}"`);
  return new Response(bytes, { headers });
}
