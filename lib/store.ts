import "server-only";
import { randomUUID, randomInt } from "node:crypto";
import { mkdir, readFile, writeFile, access, readdir } from "node:fs/promises";
import { cpSync, existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Where applications and documents are kept.
 *  - Production: Supabase (Postgres table + private Storage bucket), using the service-role key on the server only.
 *  - Development without Supabase keys: a local `.data/` folder (never used in production).
 */

export type StoredUpload = { id: string; document: string; contentType: string; size: number; originalName: string };

export type NewApplication = {
  reference: string;
  applicantType: string;
  fullName: string;
  email: string;
  phone: string;
  idNumber: string;
  dateOfBirth: string;
  ageAtClose: number;
  declinedDeclarations: string[];
  answers: Record<string, unknown>;
  documents: Record<string, string>; // document key -> upload id
};

export const BUCKET = "geyfsp-documents";
/**
 * Demo mode (GEYFSP_DEMO=1, no Supabase): the admin dashboard runs on the fictional sample in `demo-data/`, so it can be
 * shown to the client from a hosted preview. A working copy goes to the temp folder (the only writable place on Vercel),
 * so notes and status changes work during a meeting; they reset whenever the server restarts. The public forms stay closed.
 * Never set GEYFSP_DEMO on the live site. It is ignored anyway once Supabase is configured.
 */
const DEMO = process.env.GEYFSP_DEMO === "1";
export const LOCAL_DIR = DEMO ? path.join(os.tmpdir(), "geyfsp-demo") : path.join(process.cwd(), ".data");

export function isDemo(): boolean {
  return DEMO && !supabase();
}

function ensureDemoData() {
  if (!existsSync(path.join(LOCAL_DIR, "applications"))) {
    cpSync(path.join(process.cwd(), "demo-data"), LOCAL_DIR, { recursive: true });
  }
}

export function supabase(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** True on a hosted preview with no database yet (e.g. a Vercel preview for the client): forms explain this instead of failing. */
export function isPreviewOnly(): boolean {
  return process.env.NODE_ENV === "production" && !supabase() && process.env.GEYFSP_LOCAL_STORE !== "1";
}

export const PREVIEW_MESSAGE = "This is a preview of the site. Online applications open when the site goes live.";

/** Local `.data/` storage is for development only. GEYFSP_LOCAL_STORE=1 allows it in a local production build for previews. */
export function requireBackend(): SupabaseClient | "local" {
  const sb = supabase();
  if (sb) return sb;
  if (isDemo()) {
    ensureDemoData();
    return "local";
  }
  if (process.env.NODE_ENV === "production" && process.env.GEYFSP_LOCAL_STORE !== "1") {
    throw new Error("Storage is not configured: set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
  }
  return "local";
}

/** Reference like GEYFSP-2027-7KQ4M — random (not guessable or sequential), no ambiguous characters. */
export function newReference(year: number): string {
  const alphabet = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
  let code = "";
  for (let i = 0; i < 6; i++) code += alphabet[randomInt(alphabet.length)];
  return `GEYFSP-${year}-${code}`;
}

export async function saveUpload(input: {
  bytes: Uint8Array;
  contentType: string;
  ext: string;
  document: string;
  originalName: string;
}): Promise<StoredUpload> {
  const id = randomUUID();
  const backend = requireBackend();
  const meta: StoredUpload = {
    id,
    document: input.document,
    contentType: input.contentType,
    size: input.bytes.byteLength,
    originalName: input.originalName.slice(0, 200),
  };

  if (backend === "local") {
    await mkdir(path.join(LOCAL_DIR, "uploads"), { recursive: true });
    await writeFile(path.join(LOCAL_DIR, "uploads", `${id}.${input.ext}`), input.bytes);
    await writeFile(path.join(LOCAL_DIR, "uploads", `${id}.json`), JSON.stringify({ ...meta, ext: input.ext, applicationId: null }, null, 2));
    return meta;
  }

  const objectPath = `pending/${id}.${input.ext}`;
  const { error: upErr } = await backend.storage
    .from(BUCKET)
    .upload(objectPath, input.bytes, { contentType: input.contentType, upsert: false });
  if (upErr) throw new Error(`Storage upload failed: ${upErr.message}`);

  const { error: dbErr } = await backend.from("geyfsp_uploads").insert({
    id,
    document: meta.document,
    storage_path: objectPath,
    content_type: meta.contentType,
    size_bytes: meta.size,
    original_name: meta.originalName,
  });
  if (dbErr) {
    await backend.storage.from(BUCKET).remove([objectPath]);
    throw new Error(`Could not record upload: ${dbErr.message}`);
  }
  return meta;
}

/** Checks that every referenced upload exists, matches its document slot, and is not used by another application. */
export async function verifyUploads(documents: Record<string, string>): Promise<string[]> {
  const backend = requireBackend();
  const bad: string[] = [];
  const entries = Object.entries(documents);
  if (backend === "local") {
    for (const [doc, id] of entries) {
      try {
        const meta = JSON.parse(await readFile(path.join(LOCAL_DIR, "uploads", `${id}.json`), "utf8"));
        if (meta.document !== doc || meta.applicationId) bad.push(doc);
      } catch {
        bad.push(doc);
      }
    }
    return bad;
  }
  const ids = entries.map(([, id]) => id);
  if (!ids.length) return [];
  const { data, error } = await backend.from("geyfsp_uploads").select("id, document, application_id").in("id", ids);
  if (error) throw new Error(`Could not check uploads: ${error.message}`);
  for (const [doc, id] of entries) {
    const row = data?.find((r) => r.id === id);
    if (!row || row.document !== doc || row.application_id) bad.push(doc);
  }
  return bad;
}

export async function createApplication(app: NewApplication): Promise<void> {
  const backend = requireBackend();

  if (backend === "local") {
    const dir = path.join(LOCAL_DIR, "applications");
    await mkdir(dir, { recursive: true });
    for (const f of await readdir(dir)) {
      const existing = JSON.parse(await readFile(path.join(dir, f), "utf8"));
      if (existing.idNumber === app.idNumber) throw new Error("duplicate-id");
    }
    const file = path.join(dir, `${app.reference}.json`);
    try {
      await access(file);
      throw new Error("duplicate-reference");
    } catch (e) {
      if (e instanceof Error && e.message === "duplicate-reference") throw e;
    }
    await writeFile(file, JSON.stringify({ ...app, id: randomUUID(), status: "submitted", createdAt: new Date().toISOString() }, null, 2));
    for (const id of Object.values(app.documents)) {
      const metaFile = path.join(LOCAL_DIR, "uploads", `${id}.json`);
      const meta = JSON.parse(await readFile(metaFile, "utf8"));
      await writeFile(metaFile, JSON.stringify({ ...meta, applicationId: app.reference }, null, 2));
    }
    return;
  }

  // One database call: creates the application and links its uploads atomically (see supabase/migrations).
  const { error } = await backend.rpc("geyfsp_submit_application", {
    p_reference: app.reference,
    p_applicant_type: app.applicantType,
    p_full_name: app.fullName,
    p_email: app.email,
    p_phone: app.phone,
    p_id_number: app.idNumber,
    p_date_of_birth: app.dateOfBirth,
    p_age_at_close: app.ageAtClose,
    p_declined: app.declinedDeclarations,
    p_answers: app.answers,
    p_documents: app.documents,
  });
  if (error) {
    if (error.code === "23505" && error.message.includes("geyfsp_one_per_id_per_year")) throw new Error("duplicate-id");
    if (error.code === "23505") throw new Error("duplicate-reference");
    throw new Error(`Could not save application: ${error.message}`);
  }
}
