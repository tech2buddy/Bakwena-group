import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/auth";
import { listApplications } from "@/lib/admin/data";
import { STATUSES, type ApplicationSummary } from "@/lib/admin/model";
import { dayKey, fmtDay, initials, timeAgo } from "@/lib/admin/format";
import { PROGRAMME, closesAtDate, formatDate } from "@/lib/config";
import { BarList, DailyBars, ScorePill, SplitBar } from "@/components/admin/Charts";
import { StatusBadge } from "@/components/admin/StatusBadge";

export const metadata: Metadata = { title: { absolute: "Overview · GEYFSP Admin" } };

export default function OverviewPage() {
  return (
    <Suspense fallback={<OverviewSkeleton />}>
      <Overview />
    </Suspense>
  );
}

function greeting(now: Date) {
  const h = Number(new Intl.DateTimeFormat("en-ZA", { hour: "numeric", hour12: false, timeZone: "Africa/Johannesburg" }).format(now));
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

async function Overview() {
  const admin = await requireAdmin();
  const apps = await listApplications();
  const now = new Date();
  const total = apps.length;
  const count = (s: ApplicationSummary["status"]) => apps.filter((a) => a.status === s).length;
  const weekAgo = now.getTime() - 7 * 864e5;
  const thisWeek = apps.filter((a) => new Date(a.submittedAt).getTime() >= weekAgo).length;
  const closes = closesAtDate();
  const daysLeft = Math.max(0, Math.ceil((closes.getTime() - now.getTime()) / 864e5));
  const selected = count("approved");

  // Applications per day, from the first submission to today
  const perDay = new Map<string, number>();
  for (const a of apps) perDay.set(dayKey(new Date(a.submittedAt)), (perDay.get(dayKey(new Date(a.submittedAt))) ?? 0) + 1);
  const days: { day: string; label: string; value: number }[] = [];
  if (total) {
    const first = new Date(Math.min(...apps.map((a) => new Date(a.submittedAt).getTime())));
    for (let d = new Date(first); dayKey(d) <= dayKey(now); d = new Date(d.getTime() + 864e5)) {
      const k = dayKey(d);
      if (days.at(-1)?.day === k) continue;
      days.push({ day: k, label: fmtDay(d.toISOString()), value: perDay.get(k) ?? 0 });
    }
  }
  const best = days.reduce((m, d) => (d.value > m.value ? d : m), { day: "", label: "", value: 0 });

  const individuals = apps.filter((a) => a.type === "individual");
  const ageBands = [
    { key: "18", label: "18 to 23", value: apps.filter((a) => a.age <= 23).length },
    { key: "24", label: "24 to 29", value: apps.filter((a) => a.age >= 24 && a.age <= 29).length },
    { key: "30", label: "30 to 35", value: apps.filter((a) => a.age >= 30).length },
  ];
  const areas = [...apps.reduce((m, a) => m.set(a.city || "Not given", (m.get(a.city || "Not given") ?? 0) + 1), new Map<string, number>())]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([city, value]) => ({ key: city, label: city, value }));
  const scoreBands = [
    { key: "hi", label: "75 to 100", value: apps.filter((a) => a.score >= 75).length },
    { key: "mid", label: "50 to 74", value: apps.filter((a) => a.score >= 50 && a.score < 75).length },
    { key: "lo", label: "Below 50", value: apps.filter((a) => a.score < 50).length },
  ];
  const queue = apps.filter((a) => a.status === "submitted").sort((a, b) => b.score - a.score).slice(0, 5);
  const recent = apps.slice(0, 6);

  return (
    <div className="a-page">
      <header className="a-head">
        <div>
          <p className="a-kicker">{PROGRAMME.round}, {PROGRAMME.year}</p>
          <h1>{greeting(now)}, {admin.name.split(" ")[0]}.</h1>
          <p className="a-sub">
            {total ? (
              <>
                {total} applications so far, {thisWeek} in the last 7 days.{" "}
                {count("submitted") ? `${count("submitted")} are waiting for a first review.` : "Every application has been opened."}
              </>
            ) : (
              "No applications yet. They will appear here as soon as they are submitted."
            )}
          </p>
        </div>
        <div className="a-head-actions">
          <a className="a-btn ghost" href="/geyfsp/admin/export">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m0 0-4-4m4 4 4-4M5 21h14" /></svg>
            Export
          </a>
          <Link className="a-btn primary" href="/geyfsp/admin/applications?status=submitted">
            Review new applications
          </Link>
        </div>
      </header>

      <section className="a-kpis" aria-label="Key numbers">
        <Link href="/geyfsp/admin/applications" className="a-kpi">
          <span className="a-kpi-label">Applications</span>
          <b className="a-kpi-num">{total}</b>
          <span className="a-kpi-foot"><em className="a-up">+{thisWeek}</em> this week</span>
        </Link>
        <Link href="/geyfsp/admin/applications?status=submitted" className="a-kpi">
          <span className="a-kpi-label">Waiting for review</span>
          <b className="a-kpi-num">{count("submitted")}</b>
          <span className="a-kpi-foot">{count("under_review")} in review now</span>
        </Link>
        <Link href="/geyfsp/admin/applications?status=shortlisted" className="a-kpi">
          <span className="a-kpi-label">Shortlisted</span>
          <b className="a-kpi-num">{count("shortlisted")}</b>
          <span className="a-kpi-foot">for {PROGRAMME.beneficiaries} places</span>
        </Link>
        <Link href="/geyfsp/admin/applications?status=approved" className="a-kpi feature">
          <span className="a-kpi-label">Beneficiaries selected</span>
          <b className="a-kpi-num">
            {selected}<small> of {PROGRAMME.beneficiaries}</small>
          </b>
          <span className="a-places" aria-hidden="true">
            {Array.from({ length: PROGRAMME.beneficiaries }, (_, i) => (
              <i key={i} className={i < selected ? "on" : undefined} />
            ))}
          </span>
        </Link>
        <div className="a-kpi">
          <span className="a-kpi-label">Applications close</span>
          <b className="a-kpi-num">{daysLeft}<small> {daysLeft === 1 ? "day" : "days"}</small></b>
          <span className="a-kpi-foot">{formatDate(closes)}</span>
        </div>
      </section>

      <section className="a-grid">
        <article className="a-card span-2">
          <header className="a-card-head">
            <div>
              <h2>Applications per day</h2>
              <p>{best.value ? `Busiest day so far: ${best.label}, with ${best.value}.` : "Daily submissions will show here."}</p>
            </div>
          </header>
          {days.length ? <DailyBars data={days} label="Applications submitted per day" /> : <Empty text="No submissions yet." />}
        </article>

        <article className="a-card">
          <header className="a-card-head">
            <div>
              <h2>Selection pipeline</h2>
              <p>Where every application stands.</p>
            </div>
          </header>
          <BarList
            label="Applications by status"
            total={total}
            items={STATUSES.map((s) => ({ key: s.key, label: s.label, value: count(s.key), href: `/geyfsp/admin/applications?status=${s.key}` }))}
          />
        </article>

        <article className="a-card">
          <header className="a-card-head">
            <div>
              <h2>Review next</h2>
              <p>New applications with the highest screening score.</p>
            </div>
          </header>
          {queue.length ? (
            <ol className="a-queue">
              {queue.map((a) => (
                <li key={a.reference}>
                  <Link href={`/geyfsp/admin/applications/${a.reference}`}>
                    <span className="a-avatar sm" aria-hidden="true">{initials(a.name)}</span>
                    <span className="a-queue-text">
                      <b>{a.name}</b>
                      <small>{a.city} · {timeAgo(a.submittedAt, now.getTime())}</small>
                    </span>
                    <ScorePill score={a.score} />
                  </Link>
                </li>
              ))}
            </ol>
          ) : (
            <Empty text="Nothing waiting. Every new application has been opened." />
          )}
        </article>

        <article className="a-card">
          <header className="a-card-head">
            <div>
              <h2>Who is applying</h2>
              <p>Applicant type and, for individuals, gender.</p>
            </div>
          </header>
          <SplitBar
            label="Applicant type"
            parts={[
              { key: "i", label: "Individuals", value: individuals.length, tone: "t1" },
              { key: "b", label: "Businesses", value: total - individuals.length, tone: "t2" },
            ]}
          />
          <div className="a-gap" />
          <SplitBar
            label="Gender of individual applicants"
            parts={[
              { key: "f", label: "Women", value: individuals.filter((a) => a.gender === "Female").length, tone: "t1" },
              { key: "m", label: "Men", value: individuals.filter((a) => a.gender === "Male").length, tone: "t2" },
              { key: "n", label: "Not stated", value: individuals.filter((a) => a.gender !== "Female" && a.gender !== "Male").length, tone: "t3" },
            ]}
          />
        </article>

        <article className="a-card">
          <header className="a-card-head">
            <div>
              <h2>Age on closing date</h2>
              <p>The programme is for ages 18 to {PROGRAMME.maxAge}.</p>
            </div>
          </header>
          <BarList label="Applicants by age" total={total} items={ageBands} />
          <div className="a-gap" />
          <header className="a-card-head tight">
            <div>
              <h2>Screening score</h2>
              <p>Housing, finance, declarations and documents.</p>
            </div>
          </header>
          <BarList label="Applicants by screening score" total={total} items={scoreBands} />
        </article>

        <article className="a-card">
          <header className="a-card-head">
            <div>
              <h2>Top areas</h2>
              <p>Where applicants will raise their chicks.</p>
            </div>
          </header>
          <BarList label="Applicants by area" total={total} items={areas} />
        </article>

        <article className="a-card span-2">
          <header className="a-card-head">
            <div>
              <h2>Latest applications</h2>
              <p>The most recent submissions.</p>
            </div>
            <Link href="/geyfsp/admin/applications" className="a-link">View all</Link>
          </header>
          {recent.length ? (
            <ul className="a-recent">
              {recent.map((a) => (
                <li key={a.reference}>
                  <Link href={`/geyfsp/admin/applications/${a.reference}`}>
                    <span className="a-avatar sm" aria-hidden="true">{initials(a.name)}</span>
                    <span className="a-recent-name">
                      <b>{a.name}</b>
                      <small>{a.type === "business" ? a.businessName || "Business" : "Individual"} · {a.city}</small>
                    </span>
                    <span className="a-mono">{a.reference}</span>
                    <StatusBadge status={a.status} />
                    <span className="a-recent-time">{timeAgo(a.submittedAt, now.getTime())}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Empty text="No applications yet." />
          )}
        </article>
      </section>
      <p className="a-footnote">
        The screening score is a guide to help sort applications. It is not a decision: every application is reviewed by a person.
      </p>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="a-empty">{text}</p>;
}

function OverviewSkeleton() {
  return (
    <div className="a-page" aria-busy="true" aria-label="Loading overview">
      <header className="a-head">
        <div>
          <span className="skel line w30" />
          <span className="skel line h1 w60" />
          <span className="skel line w50" />
        </div>
      </header>
      <section className="a-kpis">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="a-kpi skel-card" />
        ))}
      </section>
      <section className="a-grid">
        <div className="a-card span-2 skel-card tall" />
        <div className="a-card skel-card tall" />
      </section>
    </div>
  );
}
