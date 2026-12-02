import "server-only";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { PROGRAMME } from "@/lib/config";
import { DOCUMENTS } from "@/lib/form-definition";
import { BUCKET, LOCAL_DIR, requireBackend } from "@/lib/store";
import {
  STATUS_LABEL,
  isStatus,
  requiredDocuments,
  screeningScore,
  type ActivityItem,
  type Answers,
  type ApplicationDetail,
  type ApplicationSummary,
  type DocumentItem,
  type Status,
} from "./model";

/**
 * Data access for the admin dashboard. Callers must have checked the admin session first
 * (pages call requireAdmin(); actions and route handlers call getAdmin()).
 */

type Upload = {
  id: string;
  document: string;
  contentType: string;
  size: number;
  originalName: string;
  check: { verified: boolean; by: string; at: string } | null;
};

type Raw = {
  id: string;
  reference: string;
  applicantType: "business" | "individual";
  fullName: string;
  email: string;
  phone: string;
  idNumber: string;
  dateOfBirth: string;
  ageAtClose: number;
  status: Status;
  submittedAt: string;
  declined: string[];
  answers: Answers;
  uploads: Upload[];
};

type AuditRow = { reference: string; actor: string; action: string; detail: Record<string, unknown> | null; at: string };

/* ───────────── Local development store (.data/) ───────────── */

const ADMIN_DIR = path.join(LOCAL_DIR, "admin");

async function readJson<T>(file: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await readFile(file, "utf8")) as T;
  } catch {
    return fallback;
  }
}
async function writeJson(file: string, data: unknown) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(data, null, 2));
}

type LocalApp = {
  id: string;
  reference: string;
  applicantType: "business" | "individual";
  fullName: string;
  email: string;
  phone: string;
  idNumber: string;
  dateOfBirth: string;
  ageAtClose: number;
  declinedDeclarations: string[];
  answers: Answers;
  documents: Record<string, string>;
  status: string;
  createdAt: string;
};
type LocalChecks = Record<string, { verified: boolean; by: string; at: string }>;

async function localRaw(): Promise<Raw[]> {
  const dir = path.join(LOCAL_DIR, "applications");
  let files: string[] = [];
  try {
    files = (await readdir(dir)).filter((f) => f.endsWith(".json"));
  } catch {
    return [];
  }
  const checks = await readJson<LocalChecks>(path.join(ADMIN_DIR, "checks.json"), {});
  const out: Raw[] = [];
  for (const f of files) {
    const a = await readJson<LocalApp | null>(path.join(dir, f), null);
    if (!a) continue;
    const uploads: Upload[] = [];
    for (const [doc, id] of Object.entries(a.documents ?? {})) {
      const meta = await readJson<{ contentType: string; size: number; originalName: string } | null>(
        path.join(LOCAL_DIR, "uploads", `${id}.json`),
        null,
      );
      if (meta) uploads.push({ id, document: doc, contentType: meta.contentType, size: meta.size, originalName: meta.originalName, check: checks[id] ?? null });
    }
    out.push({
      id: a.id ?? a.reference,
      reference: a.reference,
      applicantType: a.applicantType,
      fullName: a.fullName,
      email: a.email,
      phone: a.phone,
      idNumber: a.idNumber,
      dateOfBirth: a.dateOfBirth,
      ageAtClose: a.ageAtClose,
      status: isStatus(a.status) ? a.status : "submitted",
      submittedAt: a.createdAt,
      declined: a.declinedDeclarations ?? [],
      answers: a.answers ?? {},
      uploads,
    });
  }
  return out;
}

/* ───────────── Supabase ───────────── */

type DbCheck = { verified: boolean; verified_by: string; verified_at: string };
type DbUpload = {
  id: string;
  document: string;
  content_type: string;
  size_bytes: number;
  original_name: string | null;
  geyfsp_document_checks: DbCheck | DbCheck[] | null;
};
type DbApp = {
  id: string;
  reference: string;
  applicant_type: "business" | "individual";
  full_name: string;
  email: string;
  phone: string;
  id_number: string;
  date_of_birth: string;
  age_at_close: number;
  status: string;
  submitted_at: string;
  declined_declarations: string[];
  answers: Answers;
  geyfsp_uploads: DbUpload[];
};

const APP_COLUMNS =
  "id, reference, applicant_type, full_name, email, phone, id_number, date_of_birth, age_at_close, status, submitted_at, declined_declarations, answers, " +
  "geyfsp_uploads(id, document, content_type, size_bytes, original_name, geyfsp_document_checks(verified, verified_by, verified_at))";

function fromDb(r: DbApp): Raw {
  return {
    id: r.id,
    reference: r.reference,
    applicantType: r.applicant_type,
    fullName: r.full_name,
    email: r.email,
    phone: r.phone,
    idNumber: r.id_number,
    dateOfBirth: r.date_of_birth,
    ageAtClose: r.age_at_close,
    status: isStatus(r.status) ? r.status : "submitted",
    submittedAt: r.submitted_at,
    declined: r.declined_declarations ?? [],
    answers: r.answers ?? {},
    uploads: (r.geyfsp_uploads ?? []).map((u) => {
      const c = Array.isArray(u.geyfsp_document_checks) ? u.geyfsp_document_checks[0] : u.geyfsp_document_checks;
      return {
        id: u.id,
        document: u.document,
        contentType: u.content_type,
        size: u.size_bytes,
        originalName: u.original_name ?? "",
        check: c ? { verified: c.verified, by: c.verified_by, at: c.verified_at } : null,
      };
    }),
  };
}

async function allRaw(): Promise<Raw[]> {
  const backend = requireBackend();
  if (backend === "local") return localRaw();
  const { data, error } = await backend
    .from("geyfsp_applications")
    .select(APP_COLUMNS)
    .eq("programme_year", PROGRAMME.year)
    .order("submitted_at", { ascending: false });
  if (error) throw new Error(`Could not load applications: ${error.message}`);
  return (data as unknown as DbApp[]).map(fromDb);
}

async function oneRaw(reference: string): Promise<Raw | null> {
  const backend = requireBackend();
  if (backend === "local") return (await localRaw()).find((r) => r.reference === reference) ?? null;
  const { data, error } = await backend.from("geyfsp_applications").select(APP_COLUMNS).eq("reference", reference).maybeSingle();
  if (error) throw new Error(`Could not load application: ${error.message}`);
  return data ? fromDb(data as unknown as DbApp) : null;
}

/* ───────────── Shaping ───────────── */

const str = (v: unknown) => (typeof v === "string" ? v : "");

function summarise(r: Raw): ApplicationSummary {
  const a = r.answers;
  const required = requiredDocuments(r.applicantType, str(a.disability));
  const have = new Set(r.uploads.map((u) => u.document));
  const docsProvided = required.filter((d) => have.has(d.key)).length;
  const { score } = screeningScore({ answers: a, declined: r.declined, docsRequired: required.length, docsProvided });
  return {
    reference: r.reference,
    name: r.fullName,
    type: r.applicantType,
    businessName: str(a.business_name),
    email: r.email,
    phone: r.phone,
    city: (str(a.city) || str(a.business_city)).trim(),
    gender: str(a.gender),
    age: r.ageAtClose,
    status: r.status,
    submittedAt: r.submittedAt,
    score,
    housing: Object.keys(a).filter((k) => k.startsWith("h_") && a[k] === "yes").length,
    canAfford: a.can_afford === "yes",
    declined: r.declined.length,
    docsProvided,
    docsRequired: required.length,
    docsVerified: r.uploads.filter((u) => u.check?.verified).length,
  };
}

export async function listApplications(): Promise<ApplicationSummary[]> {
  const rows = (await allRaw()).map(summarise);
  return rows.sort((x, y) => y.submittedAt.localeCompare(x.submittedAt));
}

async function auditFor(r: Raw): Promise<AuditRow[]> {
  const backend = requireBackend();
  if (backend === "local") {
    const all = await readJson<AuditRow[]>(path.join(ADMIN_DIR, "audit.json"), []);
    return all.filter((x) => x.reference === r.reference);
  }
  const { data, error } = await backend
    .from("geyfsp_audit_log")
    .select("actor, action, detail, created_at")
    .eq("application_id", r.id)
    .order("created_at", { ascending: true });
  if (error) throw new Error(`Could not load activity: ${error.message}`);
  return (data ?? []).map((x) => ({ reference: r.reference, actor: x.actor, action: x.action, detail: x.detail, at: x.created_at }));
}

function describe(row: AuditRow): ActivityItem | null {
  const d = row.detail ?? {};
  if (row.action === "status" && isStatus(d.to)) {
    const from = isStatus(d.from) ? d.from : undefined;
    return { at: row.at, actor: row.actor, action: "status", from, to: d.to, text: str(d.note) };
  }
  if (row.action === "note") return { at: row.at, actor: row.actor, action: "note", text: str(d.text) };
  if (row.action === "document") {
    const def = DOCUMENTS.find((x) => x.key === d.document);
    const what = def ? `${def.ref} ${def.label}` : "a document";
    const verb = d.verified === true ? "Verified" : d.verified === false ? "Rejected" : "Cleared the check on";
    return { at: row.at, actor: row.actor, action: "document", text: `${verb} ${what}` };
  }
  return null;
}

export async function getApplication(reference: string): Promise<ApplicationDetail | null> {
  const r = await oneRaw(reference);
  if (!r) return null;
  const s = summarise(r);
  const required = requiredDocuments(r.applicantType, str(r.answers.disability));
  const { checks } = screeningScore({ answers: r.answers, declined: r.declined, docsRequired: s.docsRequired, docsProvided: s.docsProvided });

  const documents: DocumentItem[] = DOCUMENTS.flatMap((def) => {
    const u = r.uploads.find((x) => x.document === def.key);
    if (!u) return [];
    return [{
      uploadId: u.id,
      key: def.key,
      ref: def.ref,
      label: def.label,
      contentType: u.contentType,
      size: u.size,
      originalName: u.originalName,
      verified: u.check ? u.check.verified : null,
      verifiedBy: u.check?.by ?? null,
      verifiedAt: u.check?.at ?? null,
    }];
  });
  const have = new Set(documents.map((d) => d.key));
  const audit = (await auditFor(r)).map(describe).filter((x): x is ActivityItem => !!x);

  return {
    ...s,
    idNumber: r.idNumber,
    dateOfBirth: r.dateOfBirth,
    answers: r.answers,
    declinedRefs: r.declined,
    documents,
    missingDocuments: required.filter((d) => !have.has(d.key)).map((d) => ({ key: d.key, ref: d.ref, label: d.label })),
    checks,
    activity: [{ at: r.submittedAt, actor: s.name, action: "submitted" as const, text: "Application submitted" }, ...audit].sort((x, y) =>
      y.at.localeCompare(x.at),
    ),
  };
}

/* ───────────── Changes (each one is written to the audit log) ───────────── */

async function log(r: Raw, actor: string, action: string, detail: Record<string, unknown>) {
  const backend = requireBackend();
  const at = new Date().toISOString();
  if (backend === "local") {
    const file = path.join(ADMIN_DIR, "audit.json");
    const all = await readJson<AuditRow[]>(file, []);
    all.push({ reference: r.reference, actor, action, detail, at });
    await writeJson(file, all);
    return;
  }
  const { error } = await backend.from("geyfsp_audit_log").insert({ application_id: r.id, actor, action, detail });
  if (error) throw new Error(`Could not write the audit log: ${error.message}`);
}

export async function setStatus(reference: string, to: Status, actor: string, note: string): Promise<boolean> {
  const r = await oneRaw(reference);
  if (!r) return false;
  if (r.status === to) return true;
  const backend = requireBackend();
  if (backend === "local") {
    const file = path.join(LOCAL_DIR, "applications", `${reference}.json`);
    const a = await readJson<LocalApp | null>(file, null);
    if (!a) return false;
    await writeJson(file, { ...a, status: to });
  } else {
    const { error } = await backend
      .from("geyfsp_applications")
      .update({ status: to, updated_at: new Date().toISOString() })
      .eq("id", r.id);
    if (error) throw new Error(`Could not update status: ${error.message}`);
  }
  await log(r, actor, "status", { from: r.status, to, note: note || undefined });
  return true;
}

export async function addNote(reference: string, text: string, actor: string): Promise<boolean> {
  const r = await oneRaw(reference);
  if (!r) return false;
  await log(r, actor, "note", { text });
  return true;
}

/** verified: true = checked and accepted, false = not acceptable, null = clear the check. */
export async function setDocumentCheck(reference: string, uploadId: string, verified: boolean | null, actor: string): Promise<boolean> {
  const r = await oneRaw(reference);
  const upload = r?.uploads.find((u) => u.id === uploadId);
  if (!r || !upload) return false;
  const backend = requireBackend();
  if (backend === "local") {
    const file = path.join(ADMIN_DIR, "checks.json");
    const checks = await readJson<LocalChecks>(file, {});
    if (verified === null) delete checks[uploadId];
    else checks[uploadId] = { verified, by: actor, at: new Date().toISOString() };
    await writeJson(file, checks);
  } else if (verified === null) {
    const { error } = await backend.from("geyfsp_document_checks").delete().eq("upload_id", uploadId);
    if (error) throw new Error(`Could not clear the check: ${error.message}`);
  } else {
    const { error } = await backend
      .from("geyfsp_document_checks")
      .upsert({ upload_id: uploadId, verified, verified_by: actor, verified_at: new Date().toISOString() });
    if (error) throw new Error(`Could not save the check: ${error.message}`);
  }
  await log(r, actor, "document", { document: upload.document, verified });
  return true;
}

/** Where to read a submitted document from. Only documents attached to an application are served. */
export async function documentSource(
  uploadId: string,
): Promise<{ kind: "url"; url: string } | { kind: "file"; file: string; contentType: string; name: string } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(uploadId)) return null;
  const backend = requireBackend();
  if (backend === "local") {
    const meta = await readJson<{ ext: string; contentType: string; originalName: string; applicationId: string | null } | null>(
      path.join(LOCAL_DIR, "uploads", `${uploadId}.json`),
      null,
    );
    if (!meta?.applicationId) return null;
    return { kind: "file", file: path.join(LOCAL_DIR, "uploads", `${uploadId}.${meta.ext}`), contentType: meta.contentType, name: meta.originalName };
  }
  const { data, error } = await backend
    .from("geyfsp_uploads")
    .select("storage_path, application_id")
    .eq("id", uploadId)
    .maybeSingle();
  if (error || !data?.application_id) return null;
  // Short-lived link: it stops working after 2 minutes, so it is useless if copied or forwarded.
  const signed = await backend.storage.from(BUCKET).createSignedUrl(data.storage_path, 120);
  if (signed.error || !signed.data) return null;
  return { kind: "url", url: signed.data.signedUrl };
}

export const statusLabel = (s: Status) => STATUS_LABEL[s];
