import Link from "next/link";
import { PROGRAMME } from "@/lib/config";

export function SiteFooter() {
  return (
    <footer className="ftr">
      <div className="wrap">
        <div className="ftr-top">
          <div>
            <div className="wordmark"><b style={{ color: "var(--text)" }}>GEYFSP <span>2027</span></b></div>
            <p>
              The {PROGRAMME.name} is a partnership between {PROGRAMME.partners[0]} and the{" "}
              {PROGRAMME.partners[1]}, based in the City of Ekurhuleni, Gauteng.
            </p>
          </div>
          <div className="ftr-links">
            <div>
              <span className="mono">Programme</span>
              <Link href="/geyfsp#overview">Overview</Link>
              <Link href="/geyfsp#eligibility">Eligibility</Link>
              <Link href="/geyfsp#dates">Key dates</Link>
              <Link href="/geyfsp/apply">Apply</Link>
            </div>
            <div>
              <span className="mono">Contact</span>
              <a href={`mailto:${PROGRAMME.contactEmail}`}>{PROGRAMME.contactEmail}</a>
              <a href="/">Bakwena Group</a>
              <a href="/GEYFSP-2027-Call-for-Applications.pdf" download>Call for applications (PDF)</a>
            </div>
          </div>
        </div>
        <div className="ftr-bot">
          <span>© {PROGRAMME.year} {PROGRAMME.short}. All rights reserved.</span>
          <span>Personal information is processed in line with POPIA.</span>
        </div>
      </div>
    </footer>
  );
}
