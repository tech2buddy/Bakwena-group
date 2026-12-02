import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { Portal } from "@/components/Portal";
import { EligibilityCheck } from "@/components/EligibilityCheck";
import { DaysLeft, Reveal } from "@/components/Client";
import { PROGRAMME, closesAtDate, formatDate } from "@/lib/config";
import { DOCUMENTS, HOUSING_ITEMS } from "@/lib/form-definition";

const px = (id: number, w: number) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`;
const srcSet = (id: number, widths: number[]) => widths.map((w) => `${px(id, w)} ${w}w`).join(", ");

const SUPPORT_JOURNEY = [
  { t: "Chicks delivered", d: "Your flock arrives, ready to raise." },
  { t: "Training", d: "Poultry management, biosecurity and business skills." },
  { t: "Mentorship", d: "Guidance from programme partners as you grow." },
  { t: "Networks", d: "Links to funders, buyers and support programmes." },
];

const CRITERIA = [
  { t: "South African citizen", d: "Applicants must hold South African citizenship." },
  { t: `Aged ${PROGRAMME.maxAge} or younger`, d: "Age is calculated from your ID number on the closing date." },
  { t: "Living in Gauteng", d: "You must live in Gauteng, where the chicks will be raised." },
  { t: "Committed to poultry farming", d: "Individuals and registered businesses with a genuine interest in layers." },
];

const SDGS: [number, string, string][] = [
  [1, "No poverty", "#E5243B"], [2, "Zero hunger", "#DDA63A"], [4, "Quality education", "#C5192D"], [5, "Gender equality", "#FF3A21"],
  [8, "Decent work", "#A21942"], [10, "Reduced inequalities", "#DD1367"], [17, "Partnerships", "#19486A"],
];

function icsFor(closes: Date) {
  const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const start = new Date(closes.getTime() - 60 * 60 * 1000);
  const ics = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//GEYFSP//EN", "BEGIN:VEVENT",
    "UID:geyfsp-2027-closing@bakwenagroup.co.za", `DTSTAMP:${stamp(start)}`,
    `DTSTART:${stamp(start)}`, `DTEND:${stamp(closes)}`,
    "SUMMARY:GEYFSP 2027 applications close",
    "DESCRIPTION:Apply at https://bakwenagroup.co.za/geyfsp/apply",
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`;
}

export default function Home() {
  const closes = closesAtDate();
  const closesLabel = formatDate(closes);
  const closesShort = new Intl.DateTimeFormat("en-ZA", { day: "numeric", month: "short", timeZone: "Africa/Johannesburg" }).format(closes);

  return (
    <>
      <Portal />
      <Reveal />
      <SiteHeader />
      <main id="main">
        {/* Hero */}
        <section className="hero">
          <div className="media">
            <img
              src={px(31560885, 1920)}
              srcSet={srcSet(31560885, [960, 1600, 2400, 3000])}
              sizes="(max-width: 960px) 100vw, 70vw"
              alt="Three brown eggs on a black background"
              fetchPriority="high"
            />
          </div>
          <div className="wrap inner">
            <h1>
              <span className="ln"><span style={{ ["--d" as string]: "0.15s" }}>Build a poultry business</span></span>
              <span className="ln"><span className="soft" style={{ ["--d" as string]: "0.27s" }}>with support from the start.</span></span>
            </h1>
            <p className="lede fade-in" style={{ ["--d" as string]: "0.5s" }}>
              The Gauteng Emerging Young Farmers Support Programme provides layer chicks, training and mentorship to
              young farmers in Gauteng.
            </p>
            <div className="row fade-in" style={{ ["--d" as string]: "0.65s" }}>
              <Link href="/geyfsp/apply" className="btn primary">Apply now</Link>
              <a href="#eligibility" className="btn ghost">Check eligibility</a>
            </div>
            <dl className="facts-bar fade-in" style={{ ["--d" as string]: "0.8s" }}>
              <div><dt className="mono">Places in {PROGRAMME.year}</dt><dd>{PROGRAMME.beneficiaries}</dd></div>
              <div><dt className="mono">Age limit</dt><dd>{PROGRAMME.maxAge}</dd></div>
              <div><dt className="mono">Province</dt><dd>Gauteng</dd></div>
              <div><dt className="mono">Closing date</dt><dd>{closesShort}</dd></div>
            </dl>
          </div>
        </section>

        {/* Overview + at a glance */}
        <section className="sec wrap" id="overview">
          <div className="overview">
            <div className="rv">
              <h2 className="h2">About the programme</h2>
              <p className="statement">
                GEYFSP is a new annual programme that helps <b>young people start and grow small-scale poultry
                businesses</b>. It tackles the barriers young farmers face most often: start-up resources, skills,
                networks and access to markets.
              </p>
              <p className="body">
                The programme is based in the City of Ekurhuleni and run in partnership by {PROGRAMME.partners[0]} and
                the {PROGRAMME.partners[1]}. The long-term aim is to reach young farmers in all nine provinces.
              </p>
            </div>
            <aside className="glance rv" aria-labelledby="glance-title">
              <h3 id="glance-title" className="mono">At a glance</h3>
              <dl>
                <div><dt>Programme</dt><dd>{PROGRAMME.name}</dd></div>
                <div><dt>Round</dt><dd>{PROGRAMME.round}, {PROGRAMME.year}</dd></div>
                <div><dt>Support</dt><dd>Layer chicks, training, mentorship and networks</dd></div>
                <div><dt>Places</dt><dd>{PROGRAMME.beneficiaries} beneficiaries</dd></div>
                <div><dt>Who can apply</dt><dd>South African citizens aged {PROGRAMME.maxAge} or younger, living in Gauteng</dd></div>
                <div><dt>Closing date</dt><dd>{closesLabel}, 23:59</dd></div>
                <div><dt>How to apply</dt><dd>Online, or by email using the PDF form</dd></div>
              </dl>
            </aside>
          </div>
        </section>

        {/* Benefits */}
        <section className="sec wrap" id="benefits">
          <div className="sec-head">
            <h2 className="h2 rv">What beneficiaries receive</h2>
            <p className="rv">Support continues after the chicks arrive, with access to training and future development opportunities.</p>
          </div>
          <div className="bento">
            <article className="bx bx-feature rv">
              <img
                src={px(18474439, 1400)}
                srcSet={srcSet(18474439, [800, 1400, 2000])}
                sizes="(max-width:960px) 92vw, 58vw"
                alt="Portrait of a brown laying hen"
                loading="lazy"
              />
              <div className="bx-content">
                <span className="bx-index">01 · The core of the programme</span>
                <h3>Layer chicks</h3>
                <p>
                  Each beneficiary receives layer chicks to start or expand a small-scale egg business, the
                  foundation for a regular income.
                </p>
                <dl className="bx-facts">
                  <div><dt>Places</dt><dd>{PROGRAMME.beneficiaries} beneficiaries</dd></div>
                  <div><dt>Focus</dt><dd>Egg-laying hens</dd></div>
                  <div><dt>Area</dt><dd>Gauteng</dd></div>
                </dl>
              </div>
            </article>

            <article className="bx bx-side rv">
              <div className="bx-img">
                <img src={px(8761332, 900)} srcSet={srcSet(8761332, [600, 900, 1400])} sizes="(max-width:960px) 92vw, 40vw" alt="A presenter leading a business training session" loading="lazy" style={{ objectPosition: "35% 40%" }} />
              </div>
              <div className="bx-content">
                <span className="bx-index">02</span>
                <h3>Training and mentorship</h3>
                <p>Practical training in poultry management, biosecurity and running a farming business, led by programme partners.</p>
              </div>
            </article>

            <article className="bx bx-side rv">
              <div className="bx-img">
                <img src={px(30677598, 900)} srcSet={srcSet(30677598, [600, 900, 1400])} sizes="(max-width:960px) 92vw, 40vw" alt="Young professionals shaking hands at a meeting" loading="lazy" style={{ objectPosition: "50% 30%" }} />
              </div>
              <div className="bx-content">
                <span className="bx-index">03</span>
                <h3>Networks and markets</h3>
                <p>Introductions to funders, government support programmes, buyers and others in the agricultural sector.</p>
              </div>
            </article>

            <div className="journey rv">
              <div className="journey-head">
                <h3>Support doesn’t stop at delivery</h3>
                <p>Beneficiaries are supported from the day the chicks arrive.</p>
              </div>
              <ol className="journey-steps">
                {SUPPORT_JOURNEY.map((s, i) => (
                  <li key={s.t}>
                    <span className="dot" aria-hidden="true">{i + 1}</span>
                    <h4>{s.t}</h4>
                    <p>{s.d}</p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {/* Eligibility */}
        <section className="sec wrap" id="eligibility">
          <div className="sec-head">
            <h2 className="h2 rv">Who can apply</h2>
            <p className="rv">Individuals and registered businesses can apply. Applicants must meet all four requirements.</p>
          </div>
          <div className="criteria">
            <ol className="crit-list rv">
              {CRITERIA.map((c, i) => (
                <li key={c.t}>
                  <span className="n">{i + 1}</span>
                  <div><h3>{c.t}</h3><p>{c.d}</p></div>
                </li>
              ))}
            </ol>
            <EligibilityCheck closesAtIso={closes.toISOString()} closesLabel={closesLabel} maxAge={PROGRAMME.maxAge} />
          </div>
        </section>

        {/* Key dates */}
        <section className="sec wrap" id="dates">
          <div className="sec-head">
            <h2 className="h2 rv">Key dates for {PROGRAMME.year}</h2>
            <p className="rv">Dates after the closing date will be confirmed by the programme team.</p>
          </div>
          <ol className="dates rv">
            <li className="date now">
              <div className="bar" />
              <span className="when">Now</span>
              <h3>Applications open</h3>
              <p>The online application takes about 20 minutes.</p>
            </li>
            <li className="date key">
              <div className="bar" />
              <span className="when">{closesLabel}, 23:59</span>
              <h3>Applications close</h3>
              <p className="left"><DaysLeft closesAtIso={closes.toISOString()} /></p>
              <a className="link" href={icsFor(closes)} download="GEYFSP-2027-closing-date.ics">Add to calendar</a>
            </li>
            <li className="date">
              <div className="bar" />
              <span className="when">Early {PROGRAMME.year}</span>
              <h3>Review and selection</h3>
              <p>Applications are assessed and {PROGRAMME.beneficiaries} beneficiaries are selected.</p>
            </li>
            <li className="date">
              <div className="bar" />
              <span className="when">{PROGRAMME.year}</span>
              <h3>Programme starts</h3>
              <p>Chicks are delivered and training begins for selected beneficiaries.</p>
            </li>
          </ol>
        </section>

        {/* How to apply */}
        <section className="sec wrap" id="apply-steps">
          <div className="sec-head">
            <h2 className="h2 rv">How to apply</h2>
            <p className="rv">The application works on a phone or a computer. Your answers are saved on your device as you go, so you can finish later.</p>
          </div>
          <ol className="steps3">
            <li className="step rv"><span className="k">Step 1</span><h3>Check that you qualify</h3><p>Read the requirements above, or use the eligibility check.</p></li>
            <li className="step rv"><span className="k">Step 2</span><h3>Prepare your documents</h3><p>Your CV, a certified copy of your ID, references and proof of address. PDFs or clear photos are fine.</p></li>
            <li className="step rv"><span className="k">Step 3</span><h3>Complete the form</h3><p>Answer the questions, upload your documents and sign. You will receive a reference number by email.</p></li>
          </ol>
          <div className="center-cta rv">
            <Link href="/geyfsp/apply" className="btn primary">Start your application</Link>
            <a href="/GEYFSP-2027-Call-for-Applications.pdf" className="btn ghost" download>Download the PDF instead</a>
          </div>
        </section>

        {/* Requirements */}
        <section className="sec wrap">
          <div className="sec-head">
            <h2 className="h2 rv">Prepare these before you start</h2>
            <p className="rv">The application asks about your poultry housing and asks you to upload supporting documents.</p>
          </div>
          <div className="spec">
            <div className="spec-card rv">
              <h3>Housing and equipment</h3>
              <ul>{HOUSING_ITEMS.map((h) => <li key={h.key}>{h.label}</li>)}</ul>
            </div>
            <div className="spec-card rv">
              <h3>Supporting documents</h3>
              <ul>
                {DOCUMENTS.map((d) => (
                  <li key={d.key}>
                    {d.label}
                    {d.note?.includes("businesses") && <small>Businesses</small>}
                    {d.key === "doc_personal_address" && <small>Individuals</small>}
                    {d.key === "doc_disability" && <small>If applicable</small>}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Partnership */}
        <section className="sec wrap" id="partners">
          <div className="sec-head center">
            <h2 className="h2 rv">Two partners. One programme.</h2>
            <p className="rv">
              GEYFSP brings together a working poultry business and the young farmers it is built for.
            </p>
          </div>
          <div className="pship rv">
            <article className="partner">
              <div className="plaque">
                <img src="/brand/bakwena-lockup.png" alt="Bakwena Group" width={542} height={346} />
              </div>
              <span className="role">Poultry and livestock partner</span>
              <h3>Bakwena Poultry and Livestock Farming</h3>
              <p>
                A South African poultry and livestock business. It leads the programme’s training, sets its
                biosecurity standards and supports beneficiaries on the farm.
              </p>
              <a className="link" href="/">Visit Bakwena Group</a>
            </article>

            <div className="pship-link" aria-hidden="true">
              <span className="line" />
              <span className="x">×</span>
              <span className="line" />
            </div>

            <article className="partner">
              <div className="plaque">
                <img src="/brand/eyfa-logo.png" alt="Ekurhuleni Youth Farmers Association" width={363} height={283} />
              </div>
              <span className="role">Youth farmer partner</span>
              <h3>Ekurhuleni Youth Farmers Association</h3>
              <p>
                A non-profit association of young farmers in the City of Ekurhuleni. It connects the programme to the
                young people it is designed to support.
              </p>
              <span className="role-tag">Non-profit organisation</span>
            </article>
          </div>
          <ul className="commit rv" aria-label="Shared commitments">
            <li><b>Youth-led agriculture</b><span>Young people farming as a real career and business</span></li>
            <li><b>Food security</b><span>More local food for households and communities</span></li>
            <li><b>Job creation</b><span>Youth-owned enterprises that employ others</span></li>
          </ul>
        </section>

        {/* SDGs */}
        <section className="sec wrap">
          <div className="sdg-strip rv">
            <div className="sdg-head">
              <h3>Aligned with seven UN Sustainable Development Goals</h3>
              <p>From ending poverty and hunger to decent work and strong partnerships.</p>
            </div>
            <ul className="sdg-row">
              {SDGS.map(([n, t, c]) => (
                <li className="sdg" key={n} style={{ background: c }}><b>{n}</b><span>{t}</span></li>
              ))}
            </ul>
          </div>
        </section>

        {/* FAQ */}
        <section className="sec wrap" id="faq">
          <div className="sec-head center">
            <h2 className="h2 rv">Frequently asked questions</h2>
          </div>
          <div className="faq rv">
            <details><summary>When do applications close?</summary><p>Applications close on {closesLabel} at 23:59. Late applications cannot be accepted.</p></details>
            <details><summary>Can a registered business apply?</summary><p>Yes. Choose “Registered business” in the form and provide your registration and tax details. Individuals without a registered business can also apply.</p></details>
            <details><summary>What do beneficiaries commit to?</summary><p>Beneficiaries agree to attend training, allow monitoring and inspection visits, keep production and business records, follow biosecurity measures, and use the birds only for the purposes of the programme.</p></details>
            <details><summary>I don’t have a computer. Can I still apply?</summary><p>Yes. The form works on a phone and accepts photos of your documents. You can also complete the PDF and email it with your documents to {PROGRAMME.contactEmail}, using the subject line “Re: Application for the GEYFSP Programme”.</p></details>
            <details><summary>Can I change my application after submitting it?</summary><p>Not online. Email {PROGRAMME.contactEmail} and quote your reference number, and the programme team will assist you.</p></details>
            <details><summary>How is my personal information protected?</summary><p>Your details and documents are stored securely, can only be accessed by the programme team, and are used only to assess your application, in line with POPIA.</p></details>
          </div>
          <p className="faq-more rv">Another question? Email <a href={`mailto:${PROGRAMME.contactEmail}`}>{PROGRAMME.contactEmail}</a></p>
        </section>

        {/* Closing CTA */}
        <section className="finale">
          <img src={px(4530413, 1920)} srcSet={srcSet(4530413, [960, 1920, 2880])} sizes="100vw" alt="Young chicks under a warm brooder lamp" loading="lazy" />
          <div className="wrap rv">
            <h2>Ready to apply?</h2>
            <p>Applications close on {closesLabel} at 23:59. Have your documents ready before you begin.</p>
            <div className="center-cta">
              <Link href="/geyfsp/apply" className="btn primary">Apply now</Link>
              <a href="/GEYFSP-2027-Call-for-Applications.pdf" className="btn ghost" download>Download the call (PDF)</a>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
