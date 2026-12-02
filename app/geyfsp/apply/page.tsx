import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { PROGRAMME, applicationStatus, closesAtDate, formatDate } from "@/lib/config";
import { ApplicationForm } from "./ApplicationForm";

export const metadata: Metadata = {
  title: "Apply online",
  description: `Apply for the ${PROGRAMME.name} ${PROGRAMME.year}.`,
};

/** Decides at request time whether the application window is open. */
async function FormOrClosed() {
  await connection();
  const status = applicationStatus(new Date());
  const closes = formatDate(closesAtDate());

  if (status !== "open") {
    return (
      <div className="panel closed">
        <div className="section-ref">{PROGRAMME.short} {PROGRAMME.year}</div>
        <h2>{status === "closed" ? "Applications are closed." : "Applications are not open yet."}</h2>
        <p className="lede">
          {status === "closed"
            ? `The closing date was ${closes}. Thank you for your interest. Future rounds will be announced on this website.`
            : "Please check back soon."}
        </p>
        <div style={{ marginTop: 26 }}><Link href="/geyfsp" className="btn ghost">Back to the programme</Link></div>
      </div>
    );
  }
  return <ApplicationForm closesAtIso={closesAtDate().toISOString()} />;
}

export default function ApplyPage() {
  return (
    <>
      <SiteHeader solid showNav={false} />
      <main id="main" className="apply-page">
        <div className="wrap apply-head">
          <span className="mono">{PROGRAMME.round}, {PROGRAMME.year}</span>
          <h1>Apply for GEYFSP {PROGRAMME.year}</h1>
          <p>
            The application takes about 20 minutes. Your answers are saved on this device, so you can return to
            finish before {formatDate(closesAtDate())}.
          </p>
        </div>
        <div className="wrap">
          <Suspense fallback={<div className="panel"><p className="lede">Loading the application form…</p></div>}>
            <FormOrClosed />
          </Suspense>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
