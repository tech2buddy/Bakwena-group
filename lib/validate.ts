import { z } from "zod";
import { PROGRAMME, formatDate } from "./config";
import { parseSaId, ageOn } from "./sa-id";
import {
  DECLARATIONS,
  DOCUMENTS,
  EDUCATION,
  FIELD_STEP,
  GENDER,
  HOUSING_ITEMS,
  INCOME_SOURCES,
  STEPS,
  type ApplicantType,
  type ApplicationData,
  type StepKey,
} from "./form-definition";

export type Errors = Record<string, string>;

const email = z.email();
const str = (d: ApplicationData, k: string) => {
  const v = d[k];
  return typeof v === "string" ? v.trim() : "";
};
const list = (d: ApplicationData, k: string) => {
  const v = d[k];
  return Array.isArray(v) ? v : [];
};
const yesNo = (v: string) => v === "yes" || v === "no";
const UPLOAD_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function normalisePhone(raw: string): string | null {
  const digits = raw.replace(/[\s()-]/g, "");
  if (/^0\d{9}$/.test(digits)) return "+27" + digits.slice(1);
  if (/^\+27\d{9}$/.test(digits)) return digits;
  if (/^27\d{9}$/.test(digits)) return "+" + digits;
  return null;
}

/**
 * Validates the application. Used on every step in the browser and again, in full, on the server.
 * `upTo` limits validation to one step (used for the "Continue" button).
 */
export function validate(
  d: ApplicationData,
  opts: { closesAt: Date; today: Date; only?: StepKey },
): Errors {
  const e: Errors = {};
  const want = (step: StepKey) => !opts.only || opts.only === step;
  const req = (k: string, msg = "This field is required.") => {
    if (!str(d, k)) e[k] = msg;
  };
  const reqYesNo = (k: string, msg = "Please choose Yes or No.") => {
    if (!yesNo(str(d, k))) e[k] = msg;
  };

  const type = str(d, "applicant_type") as ApplicantType | "";

  if (want("eligibility")) {
    reqYesNo("citizen");
    if (str(d, "citizen") === "no") e.citizen = "Only South African citizens can apply for this programme.";
    reqYesNo("resident");
    if (str(d, "resident") === "no") e.resident = "You must live in Gauteng to apply for this programme.";
    reqYesNo("poultry_interest");
    if (str(d, "poultry_interest") === "no")
      e.poultry_interest = "This round supports poultry farming, particularly layers.";

    const idRaw = str(d, "id_number");
    if (!idRaw) e.id_number = "Please enter your 13-digit South African ID number.";
    else {
      const id = parseSaId(idRaw, opts.today);
      if (!id.valid) e.id_number = id.reason;
      else if (!id.citizen)
        e.id_number = "This ID number belongs to a permanent resident. The programme is open to South African citizens only.";
      else {
        const age = ageOn(id.dateOfBirth, opts.closesAt);
        if (age > PROGRAMME.maxAge)
          e.id_number = `You must be ${PROGRAMME.maxAge} or younger on ${formatDate(opts.closesAt)}. Your ID number shows you will be ${age}.`;
        else if (age < 18) e.id_number = `Applicants must be at least 18 years old. Your ID number shows you will be ${age}.`;
      }
    }
  }

  if (want("details")) {
    if (type !== "business" && type !== "individual") e.applicant_type = "Please choose how you are applying.";
    const em = str(d, "email");
    if (!em) e.email = "Please enter your email address.";
    else if (!email.safeParse(em).success) e.email = "Please enter a valid email address.";
    const ph = str(d, "phone");
    if (!ph) e.phone = "Please enter your cellphone number.";
    else if (!normalisePhone(ph)) e.phone = "Please enter a valid South African number, e.g. 082 123 4567.";

    if (type === "business") {
      req("business_name");
      const reg = str(d, "business_reg_number");
      if (!reg) e.business_reg_number = "This field is required.";
      else if (!/^\d{4}\/\d{6}\/\d{2}$/.test(reg))
        e.business_reg_number = "Use the CIPC format, e.g. 2021/123456/07.";
      const tax = str(d, "sars_tax_number").replace(/\s/g, "");
      if (!tax) e.sars_tax_number = "This field is required.";
      else if (!/^\d{10}$/.test(tax)) e.sars_tax_number = "A SARS tax number has 10 digits.";
      req("business_address");
      req("business_city");
      if (!/^\d{4}$/.test(str(d, "business_postal_code"))) e.business_postal_code = "Enter a 4-digit postal code.";
      reqYesNo("business_poultry_active");
      req("rep_full_name");
      req("rep_designation");
    }
    if (type === "individual") {
      req("full_name");
      req("address");
      req("city");
      if (!/^\d{4}$/.test(str(d, "postal_code"))) e.postal_code = "Enter a 4-digit postal code.";
      if (!(EDUCATION as readonly string[]).includes(str(d, "education"))) e.education = "Please choose your level of education.";
      if (!(GENDER as readonly string[]).includes(str(d, "gender"))) e.gender = "Please choose an option.";
      reqYesNo("disability");
      reqYesNo("poultry_active");
    }
  }

  if (want("housing")) {
    for (const h of HOUSING_ITEMS) reqYesNo(h.key);
  }

  if (want("finance")) {
    reqYesNo("can_afford");
    if (str(d, "can_afford") === "yes") {
      const src = list(d, "income_sources");
      if (src.length === 0) e.income_sources = "Please tick at least one source of income.";
      if (src.some((s) => !(INCOME_SOURCES as readonly string[]).includes(s))) e.income_sources = "Please choose from the list.";
      if (src.includes("Other") && !str(d, "income_other")) e.income_other = "Please specify your other source of income.";
    }
  }

  if (want("declarations")) {
    for (const dec of DECLARATIONS) reqYesNo(dec.key, "Please answer this declaration.");
  }

  if (want("documents")) {
    const dis = str(d, "disability");
    for (const doc of DOCUMENTS) {
      const v = str(d, doc.key);
      if (doc.required(type, dis) && !v) e[doc.key] = "Please upload this document.";
      else if (v && !UPLOAD_ID.test(v)) e[doc.key] = "Please upload this document again.";
    }
  }

  if (want("review")) {
    const expected = type === "business" ? str(d, "rep_full_name") : str(d, "full_name");
    const signed = str(d, "sign_name");
    if (!signed) e.sign_name = "Type your full name to sign.";
    else if (expected && signed.toLowerCase().replace(/\s+/g, " ") !== expected.toLowerCase().replace(/\s+/g, " "))
      e.sign_name = `Your signature must match the name you entered: “${expected}”.`;
    if (type === "business") req("sign_designation", "Please enter your designation (e.g. Director).");
    if (str(d, "confirm_true") !== "yes") e.confirm_true = "Please confirm that your information is true and correct.";
    if (str(d, "confirm_popia") !== "yes") e.confirm_popia = "Please give consent so we can process your application.";
  }

  return e;
}

/** The first step that has an error, so the form can send the applicant back to it. */
export function firstStepWithError(errors: Errors): StepKey | null {
  for (const s of STEPS) if (Object.keys(errors).some((k) => FIELD_STEP[k] === s.key)) return s.key;
  return null;
}

/** "No" answers that do not block submission but that applicants should be aware of. */
export function declarationsDeclined(d: ApplicationData): string[] {
  return DECLARATIONS.filter((x) => str(d, x.key) === "no").map((x) => x.ref);
}
