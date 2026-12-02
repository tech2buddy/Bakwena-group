"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import {
  DECLARATIONS,
  DOCUMENTS,
  EDUCATION,
  GENDER,
  HOUSING_ITEMS,
  INCOME_SOURCES,
  STEPS,
  type ApplicantType,
  type ApplicationData,
  type StepKey,
} from "@/lib/form-definition";
import { declarationsDeclined, firstStepWithError, validate, type Errors } from "@/lib/validate";
import { parseSaId, ageOn } from "@/lib/sa-id";
import { PROGRAMME, UPLOADS, formatDate } from "@/lib/config";
import { submitApplication } from "./actions";

const DRAFT_KEY = `geyfsp-${PROGRAMME.year}-draft`;

type UploadState = { status: "idle" | "uploading" | "done" | "error"; name?: string; message?: string };

export function ApplicationForm({ closesAtIso }: { closesAtIso: string }) {
  const closesAt = new Date(closesAtIso);
  const [data, setData] = useState<ApplicationData>({});
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Errors>({});
  const [uploads, setUploads] = useState<Record<string, UploadState>>({});
  const [restored, setRestored] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [reference, setReference] = useState("");
  const [pending, startTransition] = useTransition();
  const topRef = useRef<HTMLDivElement>(null);

  // Restore a saved draft from this device.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as { data: ApplicationData; step: number; files: Record<string, string> };
        setData(saved.data ?? {});
        setStep(Math.min(saved.step ?? 0, STEPS.length - 1));
        setUploads(
          Object.fromEntries(Object.entries(saved.files ?? {}).map(([k, name]) => [k, { status: "done", name }])),
        );
      }
    } catch {
      /* ignore a damaged draft */
    }
    setRestored(true);
  }, []);

  // Save the draft on every change.
  useEffect(() => {
    if (!restored || reference) return;
    const files = Object.fromEntries(
      Object.entries(uploads).filter(([, u]) => u.status === "done").map(([k, u]) => [k, u.name ?? "file"]),
    );
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ data, step, files }));
  }, [data, step, uploads, restored, reference]);

  const s = (k: string) => (typeof data[k] === "string" ? (data[k] as string) : "");
  const set = (k: string, v: string | string[]) => {
    setData((d) => ({ ...d, [k]: v }));
    if (errors[k]) setErrors(({ [k]: _drop, ...rest }) => rest);
  };
  const type = s("applicant_type") as ApplicantType | "";
  const current: StepKey = STEPS[step].key;

  const scrollTop = () => topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

  const focusFirstError = (errs: Errors) => {
    const k = Object.keys(errs)[0];
    if (!k) return;
    requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>(`[name="${k}"], [data-field="${k}"] input, [data-field="${k}"] button`);
      el?.focus();
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  };

  const next = () => {
    const errs = validate(data, { closesAt, today: new Date(), only: current });
    setErrors(errs);
    if (Object.keys(errs).length) return focusFirstError(errs);
    setStep((x) => Math.min(x + 1, STEPS.length - 1));
    scrollTop();
  };
  const back = () => {
    setErrors({});
    setStep((x) => Math.max(x - 1, 0));
    scrollTop();
  };
  const goTo = (key: StepKey) => {
    setErrors({});
    setStep(STEPS.findIndex((x) => x.key === key));
    scrollTop();
  };

  async function upload(docKey: string, file: File | undefined) {
    if (!file) return;
    if (!UPLOADS.types[file.type]) {
      setUploads((u) => ({ ...u, [docKey]: { status: "error", message: "Please upload a PDF, JPG or PNG file." } }));
      return;
    }
    if (file.size > UPLOADS.maxBytes) {
      setUploads((u) => ({ ...u, [docKey]: { status: "error", message: "This file is larger than 5 MB. Please upload a smaller file." } }));
      return;
    }
    setUploads((u) => ({ ...u, [docKey]: { status: "uploading", name: file.name } }));
    try {
      const body = new FormData();
      body.append("file", file);
      body.append("document", docKey);
      const res = await fetch("/api/upload", { method: "POST", body });
      const json = (await res.json()) as { id?: string; error?: string };
      if (!res.ok || !json.id) throw new Error(json.error ?? "Upload failed.");
      set(docKey, json.id);
      setUploads((u) => ({ ...u, [docKey]: { status: "done", name: file.name } }));
    } catch (err) {
      setUploads((u) => ({
        ...u,
        [docKey]: { status: "error", message: err instanceof Error ? err.message : "Upload failed. Please try again." },
      }));
    }
  }

  const submit = () => {
    setSubmitError("");
    const errs = validate(data, { closesAt, today: new Date() });
    if (Object.keys(errs).length) {
      setErrors(errs);
      const first = firstStepWithError(errs);
      if (first && first !== "review") goTo(first);
      setErrors(errs);
      return focusFirstError(errs);
    }
    startTransition(async () => {
      const res = await submitApplication(data);
      if (res.ok) {
        setReference(res.reference);
        localStorage.removeItem(DRAFT_KEY);
        scrollTop();
      } else {
        setSubmitError(res.message);
        if (res.errors) {
          setErrors(res.errors);
          const first = firstStepWithError(res.errors);
          if (first) goTo(first);
          setErrors(res.errors);
        }
      }
    });
  };

  const startOver = () => {
    if (!confirm("Clear everything you have entered and start again?")) return;
    localStorage.removeItem(DRAFT_KEY);
    setData({});
    setUploads({});
    setErrors({});
    setStep(0);
    scrollTop();
  };

  /* ───────── field helpers ───────── */
  const err = (k: string) =>
    errors[k] ? (
      <span className="msg" id={`${k}-err`} role="alert">
        {errors[k]}
      </span>
    ) : null;
  const aria = (k: string) => ({
    "aria-invalid": errors[k] ? true : undefined,
    "aria-describedby": errors[k] ? `${k}-err` : undefined,
  });

  const Text = (p: { k: string; label: string; type?: string; hint?: string; full?: boolean; auto?: string; inputMode?: "numeric" | "tel" | "email" | "text"; max?: number }) => (
    <div className={`field${p.full ? " full" : ""}${errors[p.k] ? " err" : ""}`}>
      <label htmlFor={p.k}>{p.label}</label>
      <input
        id={p.k}
        name={p.k}
        type={p.type ?? "text"}
        value={s(p.k)}
        onChange={(e) => set(p.k, e.target.value)}
        autoComplete={p.auto}
        inputMode={p.inputMode}
        maxLength={p.max}
        {...aria(p.k)}
      />
      {p.hint && !errors[p.k] && <span className="hint">{p.hint}</span>}
      {err(p.k)}
    </div>
  );

  const Radios = (p: { k: string; label: string; options: readonly string[]; full?: boolean; values?: readonly string[] }) => (
    <div className={`field${p.full ? " full" : ""}${errors[p.k] ? " err" : ""}`} data-field={p.k} role="radiogroup" aria-labelledby={`${p.k}-l`} {...aria(p.k)}>
      <span className="lbl" id={`${p.k}-l`}>{p.label}</span>
      <div className="choices">
        {p.options.map((o, i) => {
          const v = p.values ? p.values[i] : o;
          return (
            <label className="choice" key={v}>
              <input type="radio" name={p.k} value={v} checked={s(p.k) === v} onChange={() => set(p.k, v)} />
              <span>{o}</span>
            </label>
          );
        })}
      </div>
      {err(p.k)}
    </div>
  );

  const YesNo = (p: { k: string; q: React.ReactNode; small?: string }) => (
    <div className={`yn${errors[p.k] ? " err" : ""}`} data-field={p.k}>
      <div className="q" id={`${p.k}-q`}>
        {p.q}
        {p.small && <small>{p.small}</small>}
        {errors[p.k] && <small style={{ color: "var(--danger)" }} id={`${p.k}-err`} role="alert">{errors[p.k]}</small>}
      </div>
      <div className="seg" role="radiogroup" aria-labelledby={`${p.k}-q`}>
        {(["yes", "no"] as const).map((v) => (
          <label key={v}>
            <input type="radio" name={p.k} value={v} checked={s(p.k) === v} onChange={() => set(p.k, v)} />
            <span>{v === "yes" ? "Yes" : "No"}</span>
          </label>
        ))}
      </div>
    </div>
  );

  /* ───────── not ready yet ─────────
     Render nothing interactive until the browser has hydrated and restored any draft,
     so the form can never be submitted natively (which would put answers in the URL). */
  if (!restored) {
    return (
      <div className="panel" aria-busy="true">
        <div className="section-ref">Loading</div>
        <p className="lede">Preparing your application form…</p>
      </div>
    );
  }

  /* ───────── submitted ───────── */
  if (reference) {
    return (
      <div className="panel done" ref={topRef}>
        <div className="tick" aria-hidden="true">✓</div>
        <h2>Application received.</h2>
        <p className="lede">
          Thank you. Your application for the {PROGRAMME.short} {PROGRAMME.year} has been submitted. We have sent a
          confirmation to <b>{s("email")}</b>.
        </p>
        <div className="ref" aria-label="Your reference number">{reference}</div>
        <p className="lede" style={{ marginTop: 18 }}>
          Keep this reference number. Quote it in any correspondence with {PROGRAMME.contactEmail}.
        </p>
        <div style={{ marginTop: 30 }}>
          <Link href="/geyfsp" className="btn ghost">Back to the programme page</Link>
        </div>
      </div>
    );
  }

  /* ───────── eligibility summary from ID ───────── */
  const idInfo = (() => {
    const id = parseSaId(s("id_number"));
    if (!id.valid) return null;
    return { age: ageOn(id.dateOfBirth, closesAt), citizen: id.citizen };
  })();

  const visibleDocs = DOCUMENTS.filter((d) => d.applies(type, s("disability")));
  const declined = declarationsDeclined(data);

  return (
    <>
      <div ref={topRef} style={{ scrollMarginTop: 80 }} />
      <ol className="stepper" aria-label="Application progress">
        {STEPS.map((x, i) => (
          <li key={x.key} className={i < step ? "done" : i === step ? "on" : ""} aria-current={i === step ? "step" : undefined}>
            <div className="bar"><i /></div>
            <span>{x.label}</span>
          </li>
        ))}
      </ol>

      <form
        className="panel"
        method="post"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (current === "review") submit();
          else next();
        }}
      >
        <div className="section-ref">Step {step + 1} of {STEPS.length}</div>

        {current === "eligibility" && (
          <>
            <h2>Can you apply?</h2>
            <p className="lede">A few quick questions to confirm you meet the requirements before you start.</p>
            <div className="yn-list" style={{ marginTop: 22 }}>
              {YesNo({ k: "citizen", q: "Are you a South African citizen?" })}
              {YesNo({ k: "resident", q: "Do you live in Gauteng?" })}
              {YesNo({ k: "poultry_interest", q: "Do you want to farm poultry, particularly layers (egg-laying hens)?" })}
            </div>
            <div className="grid2">
              {Text({
                k: "id_number",
                label: type === "business" ? "Your ID number (business owner or representative)" : "Your South African ID number",
                inputMode: "numeric",
                max: 13,
                auto: "off",
                hint: `13 digits. We use it to confirm you are ${PROGRAMME.maxAge} or younger on ${formatDate(closesAt)}.`,
                full: true,
              })}
            </div>
            {idInfo && !errors.id_number && idInfo.citizen && idInfo.age <= PROGRAMME.maxAge && idInfo.age >= 18 && (
              <div className="note green">✓ Your ID number shows you will be {idInfo.age} on {formatDate(closesAt)}.</div>
            )}
          </>
        )}

        {current === "details" && (
          <>
            <h2>Tell us about you.</h2>
            <p className="lede">Are you applying as a registered business or as an individual?</p>
            <div className="grid2">
              {Radios({
                k: "applicant_type",
                label: "I am applying as",
                options: ["A registered business", "An individual (no registered business)"],
                values: ["business", "individual"],
                full: true,
              })}
              {Text({ k: "email", label: "Email address", type: "email", auto: "email", inputMode: "email" })}
              {Text({ k: "phone", label: "Cellphone number", type: "tel", auto: "tel", inputMode: "tel", hint: "e.g. 082 123 4567" })}
            </div>

            {type === "business" && (
              <>
                <hr />
                <div className="section-ref">Section 1 · Registered business</div>
                <p className="lede">Complete this even if the business is not currently operating.</p>
                <div className="grid2">
                  {Text({ k: "business_name", label: "Name of the business", auto: "organization" })}
                  {Text({ k: "trading_as", label: "Trading as (optional)" })}
                  {Text({ k: "business_reg_number", label: "Business registration number", hint: "e.g. 2021/123456/07" })}
                  {Text({ k: "sars_tax_number", label: "SARS tax number", inputMode: "numeric", max: 12 })}
                  {Text({ k: "business_address", label: "Physical address", full: true, auto: "street-address" })}
                  {Text({ k: "business_city", label: "Town / city", auto: "address-level2" })}
                  {Text({ k: "business_postal_code", label: "Postal code", inputMode: "numeric", max: 4, auto: "postal-code" })}
                </div>
                <div className="yn-list" style={{ marginTop: 16 }}>
                  {YesNo({ k: "business_poultry_active", q: "Is the business currently conducting poultry-related business?" })}
                </div>
                <div className="grid2">
                  {Text({ k: "rep_full_name", label: "Representative’s full name and surname", auto: "name" })}
                  {Text({ k: "rep_designation", label: "Designation", hint: "e.g. Director, Owner" })}
                </div>
              </>
            )}

            {type === "individual" && (
              <>
                <hr />
                <div className="section-ref">Section 2 · Individual applicant</div>
                <div className="grid2">
                  {Text({ k: "full_name", label: "Name and surname", full: true, auto: "name" })}
                  {Text({ k: "address", label: "Physical address", full: true, auto: "street-address" })}
                  {Text({ k: "city", label: "Town / city", auto: "address-level2" })}
                  {Text({ k: "postal_code", label: "Postal code", inputMode: "numeric", max: 4, auto: "postal-code" })}
                  {Radios({ k: "education", label: "What is your level of education?", options: EDUCATION, full: true })}
                  {Radios({ k: "gender", label: "Please indicate your gender", options: GENDER, full: true })}
                </div>
                <div className="yn-list" style={{ marginTop: 16 }}>
                  {YesNo({ k: "disability", q: "Are you a person living with a disability?" })}
                  {YesNo({ k: "poultry_active", q: "Are you currently involved in poultry-related operations?" })}
                </div>
              </>
            )}
          </>
        )}

        {current === "housing" && (
          <>
            <div className="section-ref">Section 3</div>
            <h2>Poultry housing and equipment.</h2>
            <p className="lede">Please indicate whether you meet each requirement. Honest answers help the programme team understand where support is needed.</p>
            <div className="yn-list" style={{ marginTop: 18 }}>
              {HOUSING_ITEMS.map((h) => <span key={h.key} style={{ display: "contents" }}>{YesNo({ k: h.key, q: h.key === "h_water" ? "Do you have access to clean water?" : h.label })}</span>)}
            </div>
          </>
        )}

        {current === "finance" && (
          <>
            <div className="section-ref">Section 4</div>
            <h2>Financial readiness.</h2>
            <div className="yn-list" style={{ marginTop: 18 }}>
              {YesNo({ k: "can_afford", q: "Are you able to afford feed, vaccines, bedding and other medication?" })}
            </div>
            {s("can_afford") === "yes" && (
              <div className="grid2">
                <div className={`field full${errors.income_sources ? " err" : ""}`} data-field="income_sources">
                  <span className="lbl">What is your source of income? Tick all that apply.</span>
                  <div className="choices">
                    {INCOME_SOURCES.map((o) => {
                      const cur = Array.isArray(data.income_sources) ? (data.income_sources as string[]) : [];
                      return (
                        <label className="choice" key={o}>
                          <input
                            type="checkbox"
                            name="income_sources"
                            checked={cur.includes(o)}
                            onChange={(e) => set("income_sources", e.target.checked ? [...cur, o] : cur.filter((x) => x !== o))}
                          />
                          <span>{o}</span>
                        </label>
                      );
                    })}
                  </div>
                  {err("income_sources")}
                </div>
                {Array.isArray(data.income_sources) && (data.income_sources as string[]).includes("Other") &&
                  Text({ k: "income_other", label: "Other (please specify)", full: true })}
              </div>
            )}
          </>
        )}

        {current === "declarations" && (
          <>
            <div className="section-ref">Section 5</div>
            <h2>Declaration and commitment.</h2>
            <p className="lede">
              If you are selected, you commit to the following. Please read each one and indicate whether you agree.
            </p>
            {DECLARATIONS.map((d) => (
              <div className={`decl${errors[d.key] ? " err" : ""}`} key={d.key} data-field={d.key}>
                <p id={`${d.key}-q`}><b>{d.ref} {d.title}.</b> {d.text}</p>
                <div className="seg" role="radiogroup" aria-labelledby={`${d.key}-q`}>
                  {(["yes", "no"] as const).map((v) => (
                    <label key={v}>
                      <input type="radio" name={d.key} value={v} checked={s(d.key) === v} onChange={() => set(d.key, v)} />
                      <span>{v === "yes" ? "I agree" : "No"}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
            {DECLARATIONS.some((d) => errors[d.key]) && <div className="note red" role="alert">Please answer every declaration.</div>}
            {declined.length > 0 && (
              <div className="note red">
                <span>
                  <b>Please note:</b> you answered “No” to {declined.join(", ")}. Failure to comply with these obligations may
                  result in the suspension, withdrawal or recovery of programme benefits.
                </span>
              </div>
            )}
          </>
        )}

        {current === "documents" && (
          <>
            <div className="section-ref">Section 7 · Checklist</div>
            <h2>Upload your documents.</h2>
            <p className="lede">
              PDF, JPG or PNG, up to 5 MB each. A clear phone photo is fine. Missing required documents will disqualify
              an application.
            </p>
            <div className="uploads">
              {visibleDocs.map((doc) => {
                const u = uploads[doc.key];
                const has = s(doc.key) && u?.status === "done";
                const required = doc.required(type, s("disability"));
                const cls = errors[doc.key] || u?.status === "error" ? " err" : has ? " ok" : "";
                return (
                  <div className={`up${cls}`} key={doc.key} data-field={doc.key}>
                    <div>
                      <div className="t">
                        {doc.ref} {doc.label}
                        <em>{required ? "Required" : "Optional"}</em>
                      </div>
                      {doc.note && <div className="d">{doc.note}</div>}
                      {has && <div className="file">✓ {u?.name}</div>}
                      {u?.status === "error" && <div className="bad" role="alert">{u.message}</div>}
                      {errors[doc.key] && u?.status !== "error" && <div className="bad" role="alert">{errors[doc.key]}</div>}
                    </div>
                    <label className="btn ghost sm pick">
                      {u?.status === "uploading" ? <><span className="spinner" aria-hidden="true" /> Uploading…</> : has ? "Replace" : "Choose file"}
                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                        disabled={u?.status === "uploading"}
                        aria-label={`Upload ${doc.label}`}
                        onChange={(e) => {
                          upload(doc.key, e.target.files?.[0]);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {current === "review" && (
          <>
            <div className="section-ref">Section 6 · Review and sign</div>
            <h2>Check and sign your application.</h2>
            <p className="lede">Make sure everything is correct. You cannot change your application after submitting.</p>
            <Review data={data} uploads={uploads} onEdit={goTo} />
            <hr />
            <h3>Signature</h3>
            <div className="grid2">
              {Text({
                k: "sign_name",
                label: type === "business" ? "Representative’s full name (as signature)" : "Your full name (as signature)",
                auto: "name",
                full: type !== "business",
              })}
              {type === "business" && Text({ k: "sign_designation", label: "Designation" })}
            </div>
            <div className="yn-list" style={{ marginTop: 14 }}>
              <label className={`yn${errors.confirm_true ? " err" : ""}`} data-field="confirm_true" style={{ cursor: "pointer", justifyContent: "flex-start" }}>
                <input type="checkbox" name="confirm_true" checked={s("confirm_true") === "yes"} onChange={(e) => set("confirm_true", e.target.checked ? "yes" : "")} style={{ width: 20, height: 20, accentColor: "var(--gold)", flex: "none" }} />
                <span className="q">I declare that the information in this application is true and correct.{errors.confirm_true && <small style={{ color: "var(--danger)" }}>{errors.confirm_true}</small>}</span>
              </label>
              <label className={`yn${errors.confirm_popia ? " err" : ""}`} data-field="confirm_popia" style={{ cursor: "pointer", justifyContent: "flex-start" }}>
                <input type="checkbox" name="confirm_popia" checked={s("confirm_popia") === "yes"} onChange={(e) => set("confirm_popia", e.target.checked ? "yes" : "")} style={{ width: 20, height: 20, accentColor: "var(--gold)", flex: "none" }} />
                <span className="q">
                  I consent to {PROGRAMME.partners[0]} and the Ekurhuleni Youth Farmers Association processing my personal
                  information and documents to assess this application, in line with POPIA.
                  {errors.confirm_popia && <small style={{ color: "var(--danger)" }}>{errors.confirm_popia}</small>}
                </span>
              </label>
            </div>
            <p className="lede" style={{ fontSize: ".88rem", marginTop: 14 }}>Signed electronically on {formatDate(new Date())}.</p>
            {submitError && <div className="note red" role="alert">{submitError}</div>}
          </>
        )}

        <div className="nav-row">
          <div>
            {step > 0 ? (
              <button type="button" className="btn ghost" onClick={back} disabled={pending}>Back</button>
            ) : (
              <button type="button" className="btn ghost" onClick={startOver} disabled={pending}>Start over</button>
            )}
          </div>
          <span className="saved" aria-live="polite">{restored ? "Progress saved on this device" : ""}</span>
          <button type="submit" className="btn primary" disabled={pending || Object.values(uploads).some((u) => u.status === "uploading")}>
            {current === "review" ? (pending ? "Submitting…" : "Submit application") : "Continue"}
          </button>
        </div>
      </form>
    </>
  );
}

/* ───────── review summary ───────── */
function ReviewBlock({ step, title, rows, onEdit }: { step: StepKey; title: string; rows: [string, string][]; onEdit: (k: StepKey) => void }) {
  return (
    <div className="rv-block">
      <h4>{title}<button type="button" onClick={() => onEdit(step)} aria-label={`Edit ${title}`}>Edit</button></h4>
      <dl>{rows.map(([a, b]) => <div key={a} style={{ display: "contents" }}><dt>{a}</dt><dd>{b || "—"}</dd></div>)}</dl>
    </div>
  );
}

function Review({ data, uploads, onEdit }: { data: ApplicationData; uploads: Record<string, UploadState>; onEdit: (k: StepKey) => void }) {
  const s = (k: string) => (typeof data[k] === "string" ? (data[k] as string) : "");
  const yn = (k: string) => (s(k) === "yes" ? "Yes" : s(k) === "no" ? "No" : "—");
  const type = s("applicant_type");
  return (
    <div className="review">
      <ReviewBlock onEdit={onEdit} step="eligibility" title="Eligibility" rows={[
        ["South African citizen", yn("citizen")], ["Lives in Gauteng", yn("resident")], ["ID number", s("id_number")],
      ]} />
      <ReviewBlock onEdit={onEdit} step="details" title={type === "business" ? "Business details" : "Personal details"} rows={
        type === "business"
          ? [["Business", s("business_name")], ["Trading as", s("trading_as")], ["Registration no.", s("business_reg_number")], ["SARS tax no.", s("sars_tax_number")],
             ["Address", `${s("business_address")}, ${s("business_city")}, ${s("business_postal_code")}`], ["Poultry business active", yn("business_poultry_active")],
             ["Representative", `${s("rep_full_name")} (${s("rep_designation")})`], ["Email", s("email")], ["Phone", s("phone")]]
          : [["Name", s("full_name")], ["Address", `${s("address")}, ${s("city")}, ${s("postal_code")}`], ["Education", s("education")], ["Gender", s("gender")],
             ["Disability", yn("disability")], ["In poultry operations", yn("poultry_active")], ["Email", s("email")], ["Phone", s("phone")]]
      } />
      <ReviewBlock onEdit={onEdit} step="housing" title="Housing and equipment" rows={HOUSING_ITEMS.map((h) => [h.label, yn(h.key)])} />
      <ReviewBlock onEdit={onEdit} step="finance" title="Financial readiness" rows={[
        ["Can afford running costs", yn("can_afford")],
        ["Income sources", (Array.isArray(data.income_sources) ? (data.income_sources as string[]) : []).map((x) => (x === "Other" ? `Other: ${s("income_other")}` : x)).join(", ")],
      ]} />
      <ReviewBlock onEdit={onEdit} step="declarations" title="Declarations" rows={DECLARATIONS.map((d) => [`${d.ref} ${d.title}`, s(d.key) === "yes" ? "I agree" : s(d.key) === "no" ? "No" : "—"])} />
      <ReviewBlock onEdit={onEdit} step="documents" title="Documents" rows={DOCUMENTS.filter((d) => d.applies(type as ApplicantType, s("disability"))).map((d) => [`${d.ref} ${d.label}`, uploads[d.key]?.status === "done" ? `✓ ${uploads[d.key]?.name}` : "Not uploaded"])} />
    </div>
  );
}
