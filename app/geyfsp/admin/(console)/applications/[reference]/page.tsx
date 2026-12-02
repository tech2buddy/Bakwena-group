import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { requireAdmin } from "@/lib/admin/auth";
import { getApplication, listApplications } from "@/lib/admin/data";
import { fmtBytes, fmtDate, fmtDateTime, initials } from "@/lib/admin/format";
import { STATUS_LABEL, type ActivityItem, type Answers } from "@/lib/admin/model";
import { DECLARATIONS, HOUSING_ITEMS } from "@/lib/form-definition";
import { PROGRAMME } from "@/lib/config";
import { ScoreRing } from "@/components/admin/Charts";
import { DocumentCheck, NoteComposer, RevealId, StatusControl } from "@/components/admin/ApplicationActions";

export const metadata: Metadata = { title: "Application" };

export default function ApplicationPage({ params }: PageProps<"/geyfsp/admin/applications/[reference]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Detail params={params} />
    </Suspense>
  );
}

const str = (v: unknown) => (typeof v === "string" ? v : "");
const yn = (v: unknown) => (v === "yes" ? "Yes" : v === "no" ? "No" : "—");

async function Detail({ params }: { params: Promise<{ reference: string }> }) {
  await requireAdmin();
  const { reference } = await params;
  const ref = decodeURIComponent(reference).toUpperCase();
  const [app, all] = await Promise.all([getApplication(ref), listApplications()]);
  if (!app) notFound();

  const i = all.findIndex((a) => a.reference === app.reference);
  const prev = i > 0 ? all[i - 1] : null;
  const next = i >= 0 && i < all.length - 1 ? all[i + 1] : null;
  const a: Answers = app.answers;
  const business = app.type === "business";
  const digits = app.phone.replace(/\D/g, "");
  const waNumber = digits.startsWith("0") ? `27${digits.slice(1)}` : digits;

  return (
    <div className="a-page detail">
      <nav className="a-crumbs" aria-label="Breadcrumb">
        <Link href="/geyfsp/admin/applications">Applications</Link>
        <span aria-hidden="true">/</span>
        <span className="a-mono">{app.reference}</span>
        <span className="a-crumbs-nav">
          {prev ? (
            <Link href={`/geyfsp/admin/applications/${prev.reference}`} className="a-icon-btn" aria-label={`Newer: ${prev.name}`} title={`Newer: ${prev.name}`}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
            </Link>
          ) : <span className="a-icon-btn off" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6" /></svg></span>}
          <small>{i + 1} of {all.length}</small>
          {next ? (
            <Link href={`/geyfsp/admin/applications/${next.reference}`} className="a-icon-btn" aria-label={`Older: ${next.name}`} title={`Older: ${next.name}`}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
            </Link>
          ) : <span className="a-icon-btn off" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m9 18 6-6-6-6" /></svg></span>}
        </span>
      </nav>

      <header className="a-hero">
        <span className="a-avatar xl" aria-hidden="true">{initials(app.name)}</span>
        <div className="a-hero-text">
          <h1>{app.name}</h1>
          <p className="a-hero-meta">
            <span>{business ? app.businessName || "Business" : "Individual applicant"}</span>
            {app.city && <span>{app.city}</span>}
            <span>Age {app.age} on closing date</span>
            <span>Submitted {fmtDateTime(app.submittedAt)}</span>
          </p>
        </div>
        <div className="a-hero-status">
          <StatusControl reference={app.reference} status={app.status} />
        </div>
      </header>

      {(app.declinedRefs.length > 0 || app.missingDocuments.length > 0) && (
        <div className="a-flags" role="note">
          {app.declinedRefs.length > 0 && (
            <p>
              <b>Declined {app.declinedRefs.length === 1 ? "a declaration" : `${app.declinedRefs.length} declarations`}:</b>{" "}
              {app.declinedRefs.map((r) => `${r} ${DECLARATIONS.find((d) => d.ref === r)?.title ?? ""}`).join(", ")}.
            </p>
          )}
          {app.missingDocuments.length > 0 && (
            <p>
              <b>Missing {app.missingDocuments.length === 1 ? "a required document" : `${app.missingDocuments.length} required documents`}:</b>{" "}
              {app.missingDocuments.map((d) => `${d.ref} ${d.label}`).join(", ")}.
            </p>
          )}
        </div>
      )}

      <div className="a-detail">
        <div className="a-detail-main">
          <Section title={business ? "Business and representative" : "Applicant"} n="2">
            <dl className="a-dl">
              {business ? (
                <>
                  <Item k="Business name" v={str(a.business_name)} />
                  <Item k="Trading as" v={str(a.trading_as)} />
                  <Item k="CIPC registration" v={str(a.business_reg_number)} mono />
                  <Item k="SARS tax number" v={str(a.sars_tax_number)} mono />
                  <Item k="Business address" v={[str(a.business_address), str(a.business_city), str(a.business_postal_code)].filter(Boolean).join(", ")} wide />
                  <Item k="Already farming poultry" v={yn(a.business_poultry_active)} />
                  <Item k="Representative" v={`${str(a.rep_full_name)}${str(a.rep_designation) ? `, ${str(a.rep_designation)}` : ""}`} />
                </>
              ) : (
                <>
                  <Item k="Full name" v={app.name} />
                  <Item k="Gender" v={str(a.gender)} />
                  <Item k="Education" v={str(a.education)} />
                  <Item k="Disability" v={yn(a.disability)} />
                  <Item k="Address" v={[str(a.address), str(a.city), str(a.postal_code)].filter(Boolean).join(", ")} wide />
                  <Item k="Already farming poultry" v={yn(a.poultry_active)} />
                </>
              )}
              <div className="a-dl-item">
                <dt>ID number</dt>
                <dd><RevealId value={app.idNumber} /></dd>
              </div>
              <Item k="Date of birth" v={fmtDate(app.dateOfBirth)} />
              <Item k="Email" v={app.email} />
              <Item k="Phone" v={app.phone} mono />
            </dl>
          </Section>

          <Section title="Housing and equipment" n="3" aside={`${app.housing} of ${HOUSING_ITEMS.length} in place`}>
            <ul className="a-checks">
              {HOUSING_ITEMS.map((h) => (
                <li key={h.key} className={a[h.key] === "yes" ? "yes" : "no"}>
                  <i aria-hidden="true">{a[h.key] === "yes" ? <Tick /> : <Cross />}</i>
                  <span>{h.label}</span>
                  <small>{a[h.key] === "yes" ? "In place" : "Not yet"}</small>
                </li>
              ))}
            </ul>
          </Section>

          <Section title="Financial readiness" n="4">
            <dl className="a-dl">
              <Item k="Can fund feed, vaccines and running costs" v={yn(a.can_afford)} wide />
              <Item
                k="Sources of income"
                v={[...(Array.isArray(a.income_sources) ? a.income_sources : []), str(a.income_other)].filter(Boolean).join(", ") || "—"}
                wide
              />
            </dl>
          </Section>

          <Section title="Declarations" n="5" aside={`${DECLARATIONS.length - app.declinedRefs.length} of ${DECLARATIONS.length} accepted`}>
            <ul className="a-checks">
              {DECLARATIONS.map((d) => {
                const ok = a[d.key] === "yes";
                return (
                  <li key={d.key} className={ok ? "yes" : "no"}>
                    <i aria-hidden="true">{ok ? <Tick /> : <Cross />}</i>
                    <span><span className="a-ref">{d.ref}</span> {d.title}</span>
                    <small>{ok ? "Accepted" : "Declined"}</small>
                  </li>
                );
              })}
            </ul>
          </Section>

          <Section title="Documents" n="7" aside={`${app.docsVerified} of ${app.documents.length} verified`}>
            <ul className="a-docs-list">
              {app.documents.map((d) => (
                <li key={d.uploadId}>
                  <span className="a-file" aria-hidden="true">{d.contentType === "application/pdf" ? "PDF" : d.contentType === "image/png" ? "PNG" : "JPG"}</span>
                  <span className="a-doc-text">
                    <b><span className="a-ref">{d.ref}</span> {d.label}</b>
                    <small>
                      {d.originalName || "Upload"} · {fmtBytes(d.size)}
                      {d.verifiedBy && d.verifiedAt && ` · ${d.verified ? "Verified" : "Rejected"} by ${d.verifiedBy}, ${fmtDateTime(d.verifiedAt)}`}
                    </small>
                  </span>
                  <a className="a-btn ghost sm" href={`/geyfsp/admin/documents/${d.uploadId}`} target="_blank" rel="noopener">
                    View
                  </a>
                  <DocumentCheck reference={app.reference} uploadId={d.uploadId} verified={d.verified} />
                </li>
              ))}
              {app.missingDocuments.map((d) => (
                <li key={d.key} className="missing">
                  <span className="a-file" aria-hidden="true">—</span>
                  <span className="a-doc-text">
                    <b><span className="a-ref">{d.ref}</span> {d.label}</b>
                    <small>Required but not uploaded</small>
                  </span>
                </li>
              ))}
            </ul>
          </Section>

          <Section title="Signed" n="6">
            <dl className="a-dl">
              <Item k="Signed by" v={`${str(a.sign_name)}${str(a.sign_designation) ? `, ${str(a.sign_designation)}` : ""}`} />
              <Item k="Confirmed information is true" v={yn(a.confirm_true)} />
              <Item k="POPIA consent" v={yn(a.confirm_popia)} />
              <Item k="Date" v={fmtDate(app.submittedAt)} />
            </dl>
          </Section>
        </div>

        <aside className="a-detail-side">
          <section className="a-card">
            <header className="a-card-head tight">
              <div>
                <h2>Screening score</h2>
                <p>A guide for sorting, not a decision.</p>
              </div>
            </header>
            <div className="a-scorebox">
              <ScoreRing score={app.score} />
              <ul className="a-score-checks">
                {app.checks.map((c) => (
                  <li key={c.key}>
                    <span>{c.label}</span>
                    <small>{c.detail}</small>
                    <span className="a-score-track" aria-hidden="true"><i style={{ width: `${c.value * 100}%` }} /></span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className="a-card">
            <header className="a-card-head tight">
              <div><h2>Contact</h2></div>
            </header>
            <div className="a-contact">
              <a href={`mailto:${app.email}?subject=${encodeURIComponent(`${PROGRAMME.short} ${PROGRAMME.year} application ${app.reference}`)}`}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></svg>
                <span><b>Email</b><small>{app.email}</small></span>
              </a>
              <a href={`tel:${app.phone}`}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z" /></svg>
                <span><b>Call</b><small>{app.phone}</small></span>
              </a>
              <a href={`https://wa.me/${waNumber}`} target="_blank" rel="noopener noreferrer">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.3-3.9A8 8 0 1 1 8 19l-4 1Z" /></svg>
                <span><b>WhatsApp</b><small>Opens a chat</small></span>
              </a>
            </div>
          </section>

          <section className="a-card">
            <header className="a-card-head tight">
              <div>
                <h2>Activity</h2>
                <p>Every change is recorded.</p>
              </div>
            </header>
            <NoteComposer reference={app.reference} />
            <ol className="a-timeline">
              {app.activity.map((e, k) => (
                <Activity key={k} e={e} />
              ))}
            </ol>
          </section>
        </aside>
      </div>
    </div>
  );
}

function Activity({ e }: { e: ActivityItem }) {
  let title: ReactNode = e.text;
  if (e.action === "status" && e.to) title = <>Moved to <b>{STATUS_LABEL[e.to]}</b>{e.from ? <> from {STATUS_LABEL[e.from]}</> : null}</>;
  if (e.action === "note") title = "Added a note";
  return (
    <li className={`ev ev-${e.action}`}>
      <i aria-hidden="true" />
      <div>
        <p className="ev-title">{title}</p>
        {(e.action === "note" || (e.action === "status" && e.text)) && <blockquote>{e.text}</blockquote>}
        <small>{e.actor} · {fmtDateTime(e.at)}</small>
      </div>
    </li>
  );
}

function Section({ title, n, aside, children }: { title: string; n: string; aside?: string; children: ReactNode }) {
  return (
    <section className="a-card a-section">
      <header className="a-card-head">
        <div>
          <span className="a-sec-n">Section {n}</span>
          <h2>{title}</h2>
        </div>
        {aside && <span className="a-sec-aside">{aside}</span>}
      </header>
      {children}
    </section>
  );
}

function Item({ k, v, mono, wide }: { k: string; v: string; mono?: boolean; wide?: boolean }) {
  return (
    <div className={`a-dl-item${wide ? " wide" : ""}`}>
      <dt>{k}</dt>
      <dd className={mono ? "a-mono" : undefined}>{v || "—"}</dd>
    </div>
  );
}

const Tick = () => (
  <svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
);
const Cross = () => (
  <svg viewBox="0 0 24 24"><path d="M7 7l10 10M17 7 7 17" /></svg>
);

function DetailSkeleton() {
  return (
    <div className="a-page detail" aria-busy="true" aria-label="Loading application">
      <span className="skel line w30" />
      <header className="a-hero">
        <span className="a-avatar xl skel" />
        <div className="a-hero-text">
          <span className="skel line h1 w40" />
          <span className="skel line w60" />
        </div>
      </header>
      <div className="a-detail">
        <div className="a-detail-main">
          <div className="a-card skel-card tall" />
          <div className="a-card skel-card tall" />
        </div>
        <aside className="a-detail-side">
          <div className="a-card skel-card tall" />
        </aside>
      </div>
    </div>
  );
}
