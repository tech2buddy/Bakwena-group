"use client";

import Link from "next/link";
import { useState } from "react";
import { parseSaId, ageOn } from "@/lib/sa-id";

type YN = "" | "yes" | "no";

/** Instant self-check using the same ID rules as the application form. Nothing is sent or stored. */
export function EligibilityCheck({ closesAtIso, closesLabel, maxAge }: { closesAtIso: string; closesLabel: string; maxAge: number }) {
  const [a, setA] = useState<Record<string, YN>>({ citizen: "", gauteng: "", poultry: "" });
  const [id, setId] = useState("");

  const Q = ({ k, q }: { k: string; q: string }) => (
    <div className="q">
      <span id={`ec-${k}`}>{q}</span>
      <div className="seg" role="radiogroup" aria-labelledby={`ec-${k}`}>
        {(["yes", "no"] as const).map((v) => (
          <label key={v}>
            <input type="radio" name={`ec-${k}`} checked={a[k] === v} onChange={() => setA((x) => ({ ...x, [k]: v }))} />
            <span>{v === "yes" ? "Yes" : "No"}</span>
          </label>
        ))}
      </div>
    </div>
  );

  let verdict: { kind: "yes" | "no" | "wait"; text: string };
  const digits = id.replace(/\s/g, "");
  const parsed = digits.length === 13 ? parseSaId(digits) : null;
  if (a.citizen === "no") verdict = { kind: "no", text: "The programme is open to South African citizens only." };
  else if (a.gauteng === "no") verdict = { kind: "no", text: "You need to live in Gauteng to apply." };
  else if (a.poultry === "no") verdict = { kind: "no", text: "This round supports poultry farming, particularly layers." };
  else if (parsed && !parsed.valid) verdict = { kind: "no", text: parsed.reason };
  else if (parsed && parsed.valid && !parsed.citizen) verdict = { kind: "no", text: "This ID belongs to a permanent resident. Applicants must be SA citizens." };
  else if (parsed && parsed.valid) {
    const age = ageOn(parsed.dateOfBirth, new Date(closesAtIso));
    if (age > maxAge) verdict = { kind: "no", text: `You'll be ${age} on ${closesLabel}. The age limit is ${maxAge}.` };
    else if (age < 18) verdict = { kind: "no", text: `You'll be ${age} on ${closesLabel}. Applicants must be 18 or older.` };
    else if (a.citizen === "yes" && a.gauteng === "yes" && a.poultry === "yes")
      verdict = { kind: "yes", text: `You meet the requirements. You will be ${age} on ${closesLabel}.` };
    else verdict = { kind: "wait", text: "Answer the three questions above." };
  } else verdict = { kind: "wait", text: "Answer the questions and enter your ID number to check." };

  return (
    <div className="checker" aria-live="polite">
      <h3>Check your eligibility</h3>
      <p>This check runs in your browser. Nothing you enter here is sent or stored.</p>
      {Q({ k: "citizen", q: "South African citizen?" })}
      {Q({ k: "gauteng", q: "Living in Gauteng?" })}
      {Q({ k: "poultry", q: "Want to farm poultry (layers)?" })}
      <div className="idrow">
        <label htmlFor="ec-id">SA ID number</label>
        <input id="ec-id" inputMode="numeric" maxLength={13} autoComplete="off" placeholder="0000000000000" value={id} onChange={(e) => setId(e.target.value.replace(/[^\d]/g, ""))} />
        <small>Used only to calculate your age on {closesLabel}.</small>
      </div>
      <div className={`verdict ${verdict.kind}`}>
        <span className="dot" aria-hidden="true" />
        <span>{verdict.text}</span>
      </div>
      {verdict.kind === "yes" && (
        <Link href="/geyfsp/apply" className="btn primary go">
          Start your application
        </Link>
      )}
    </div>
  );
}
