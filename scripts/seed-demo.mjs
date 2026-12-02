// Fills a folder with fictional sample applications so the admin dashboard can be previewed.
//   node scripts/seed-demo.mjs             -> .data/      (local development)
//   node scripts/seed-demo.mjs demo-data   -> demo-data/  (committed; used by demo mode, GEYFSP_DEMO=1)
// Every person, ID number and document in it is made up. Production uses Supabase and never reads these folders.
import { mkdir, writeFile, rm } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";

const DIR = path.resolve(process.cwd(), process.argv[2] ?? ".data");
let seed = 20270115;
const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const pick = (a) => a[Math.floor(rnd() * a.length)];
const chance = (p) => rnd() < p;

const FIRST_F = ["Lerato", "Thandeka", "Naledi", "Palesa", "Zanele", "Nomvula", "Refilwe", "Ayanda", "Kgomotso", "Boitumelo", "Mpho", "Lindiwe", "Dineo", "Nokuthula"];
const FIRST_M = ["Sipho", "Thabo", "Kagiso", "Tshepo", "Mandla", "Lwazi", "Bongani", "Tebogo", "Sibusiso", "Katlego", "Musa", "Neo", "Themba", "Lebo"];
const LAST = ["Mokoena", "Dlamini", "Nkosi", "Khumalo", "Mahlangu", "Molefe", "Ndlovu", "Mabena", "Zulu", "Mthembu", "Sithole", "Radebe", "Maseko", "Mofokeng", "Shabalala", "Baloyi", "Mashaba", "Ngcobo"];
const CITIES = ["Tembisa", "Katlehong", "Thokoza", "Daveyton", "Benoni", "Germiston", "Kempton Park", "Vosloorus", "Springs", "Boksburg", "Alberton", "Duduza", "KwaThema", "Tsakane"];
const EDU = ["Grade 12 only", "Grade 12 only", "Nated courses (N4, N6, etc.)", "Diploma / Bachelor's degree", "Diploma / Bachelor's degree", "ABET / No formal education", "Master's degree"];
const H = ["h_structure", "h_predator", "h_ventilation", "h_lockable", "h_chick_feeders", "h_heat", "h_bedding", "h_layer_feeders", "h_water"];
const BIZ = ["Farms", "Poultry", "Agri", "Eggs", "Holdings"];

function saId(dob, female) {
  const yy = String(dob.getFullYear()).slice(2);
  const mm = String(dob.getMonth() + 1).padStart(2, "0");
  const dd = String(dob.getDate()).padStart(2, "0");
  const g = String(female ? Math.floor(rnd() * 5000) : 5000 + Math.floor(rnd() * 5000)).padStart(4, "0");
  const base = `${yy}${mm}${dd}${g}08`;
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    let d = +base[i];
    if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return base + ((10 - (sum % 10)) % 10);
}
function code() {
  const a = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
  let s = "";
  for (let i = 0; i < 6; i++) s += pick(a);
  return s;
}

function pdf(title) {
  const text = `Sample document - ${title}`.replace(/[()\\]/g, "");
  const stream = `BT /F1 20 Tf 60 760 Td (${text}) Tj 0 -30 Td /F1 12 Tf (Fictional sample for previewing the GEYFSP admin dashboard.) Tj ET`;
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let out = "%PDF-1.4\n";
  const offs = [];
  objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return out;
}

const DOCS = {
  always: ["doc_cv", "doc_references", "doc_id", "doc_site_address"],
  business: ["doc_business_reg", "doc_tax", "doc_business_address", "doc_education"],
  individual: ["doc_education", "doc_personal_address"],
};
const NAMES = {
  doc_cv: "CV", doc_references: "References", doc_id: "Certified ID", doc_site_address: "Proof of site address",
  doc_business_reg: "CIPC registration", doc_tax: "SARS tax registration", doc_business_address: "Proof of business address",
  doc_education: "Qualifications", doc_personal_address: "Proof of address", doc_disability: "Proof of disability",
};
const NOTES = [
  "Called the applicant to confirm the site address. Visit to be scheduled.",
  "Strong housing set-up. Photos of the coop requested by email.",
  "ID copy certification date is older than 3 months; requested a new copy.",
  "Applicant already keeps 40 broilers and wants to move to layers.",
];

await rm(DIR, { recursive: true, force: true });
await mkdir(path.join(DIR, "applications"), { recursive: true });
await mkdir(path.join(DIR, "uploads"), { recursive: true });
await mkdir(path.join(DIR, "admin"), { recursive: true });

const now = new Date();
const opened = new Date(now.getTime() - 22 * 864e5);
const audit = [];
const checks = {};
const STAT = [["submitted", 0.42], ["under_review", 0.27], ["shortlisted", 0.14], ["approved", 0.05], ["unsuccessful", 0.1], ["withdrawn", 0.02]];
const N = 58;

for (let i = 0; i < N; i++) {
  const female = chance(0.52);
  const first = pick(female ? FIRST_F : FIRST_M);
  const last = pick(LAST);
  const fullName = `${first} ${last}`;
  const business = chance(0.3);
  const age = 19 + Math.floor(rnd() * 17);
  const dob = new Date(2027 - age - 1, Math.floor(rnd() * 12), 1 + Math.floor(rnd() * 27));
  const t = opened.getTime() + Math.pow(rnd(), 0.6) * (now.getTime() - opened.getTime());
  const createdAt = new Date(t).toISOString();
  const city = pick(CITIES);
  const strong = chance(0.55);
  const answers = {
    citizen: "yes", resident: "yes", poultry_interest: "yes", id_number: saId(dob, female),
    applicant_type: business ? "business" : "individual",
    email: `${first}.${last}${i}@example.com`.toLowerCase(),
    phone: `+277${Math.floor(10000000 + rnd() * 89999999)}`,
    can_afford: chance(strong ? 0.9 : 0.45) ? "yes" : "no",
    sign_name: fullName, confirm_true: "yes", confirm_popia: "yes",
  };
  for (const h of H) answers[h] = chance(strong ? 0.88 : 0.45) ? "yes" : "no";
  if (answers.can_afford === "yes") answers.income_sources = [pick(["Full salaried income", "Self-employed", "Business income", "Family allowance", "Social grant"])];
  for (const d of ["d_5_1", "d_5_2", "d_5_3", "d_5_4", "d_5_5"]) answers[d] = chance(0.96) ? "yes" : "no";
  const disability = !business && chance(0.06) ? "yes" : "no";
  if (business) {
    Object.assign(answers, {
      business_name: `${last} ${pick(BIZ)} (Pty) Ltd`,
      business_reg_number: `20${10 + Math.floor(rnd() * 15)}/${String(Math.floor(rnd() * 999999)).padStart(6, "0")}/07`,
      sars_tax_number: String(9000000000 + Math.floor(rnd() * 999999999)),
      business_address: `${1 + Math.floor(rnd() * 400)} Main Road`, business_city: city,
      business_postal_code: String(1400 + Math.floor(rnd() * 400)),
      business_poultry_active: chance(0.6) ? "yes" : "no",
      rep_full_name: fullName, rep_designation: "Director", sign_designation: "Director",
    });
  } else {
    Object.assign(answers, {
      full_name: fullName,
      address: `${1 + Math.floor(rnd() * 3000)} ${pick(["Mabaso", "Khumalo", "Moshoeshoe", "Rabe", "Nyathi"])} Street`, city,
      postal_code: String(1400 + Math.floor(rnd() * 400)), education: pick(EDU),
      gender: female ? "Female" : "Male", disability, poultry_active: chance(0.5) ? "yes" : "no",
    });
  }
  const docKeys = [...DOCS.always, ...(business ? DOCS.business : DOCS.individual), ...(disability === "yes" ? ["doc_disability"] : [])];
  const reference = `GEYFSP-2027-${code()}`;
  const documents = {};
  for (const k of docKeys) {
    if (!strong && chance(0.12) && k !== "doc_id") continue; // a few incomplete applications
    const id = randomUUID();
    const bytes = pdf(`${NAMES[k]} - ${fullName}`);
    await writeFile(path.join(DIR, "uploads", `${id}.pdf`), bytes);
    await writeFile(
      path.join(DIR, "uploads", `${id}.json`),
      JSON.stringify({ id, document: k, contentType: "application/pdf", size: bytes.length, originalName: `${NAMES[k]}.pdf`, ext: "pdf", applicationId: reference }, null, 2),
    );
    documents[k] = id;
  }
  let r = rnd();
  let status = "submitted";
  for (const [s, p] of STAT) { if ((r -= p) <= 0) { status = s; break; } }
  if (!strong && (status === "shortlisted" || status === "approved")) status = "under_review";
  if ((now.getTime() - t) / 864e5 < 2) status = "submitted";
  const declined = ["d_5_1", "d_5_2", "d_5_3", "d_5_4", "d_5_5"].map((k, j) => (answers[k] === "no" ? `5.${j + 1}` : null)).filter(Boolean);
  const app = {
    id: randomUUID(), reference, applicantType: business ? "business" : "individual", fullName, email: answers.email, phone: answers.phone,
    idNumber: answers.id_number, dateOfBirth: dob.toISOString().slice(0, 10), ageAtClose: age, declinedDeclarations: declined,
    answers, documents, status, createdAt, demo: true,
  };
  await writeFile(path.join(DIR, "applications", `${reference}.json`), JSON.stringify(app, null, 2));

  // History never runs past "now": later steps are squeezed into the time that has passed.
  const span = now.getTime() - 10 * 60e3 - t;
  const when = (h) => new Date(t + Math.min(h * 3600e3, span * (1 - 1 / (1 + h / 6)))).toISOString();
  const step = (h, actor, action, detail) => audit.push({ reference, actor, action, detail, at: when(h) });
  const reviewer = pick(["Programme admin", "Programme admin", "Selection panel"]);
  if (status !== "submitted") {
    step(20, reviewer, "status", { from: "submitted", to: "under_review" });
    let h = 22;
    for (const [k, id] of Object.entries(documents)) {
      if (chance(0.7)) {
        const ok = chance(0.93);
        checks[id] = { verified: ok, by: reviewer, at: when(h) };
        step(h, reviewer, "document", { document: k, verified: ok });
        h += 0.2;
      }
    }
    if (chance(0.4)) step(h + 1, reviewer, "note", { text: pick(NOTES) });
    if (status !== "under_review") step(h + 30, reviewer, "status", { from: "under_review", to: status, note: status === "unsuccessful" ? "Housing not ready for this round." : undefined });
  }
}
await writeFile(path.join(DIR, "admin", "audit.json"), JSON.stringify(audit, null, 2));
await writeFile(path.join(DIR, "admin", "checks.json"), JSON.stringify(checks, null, 2));
console.log(`Seeded ${N} fictional applications into ${path.relative(process.cwd(), DIR)}/`);
