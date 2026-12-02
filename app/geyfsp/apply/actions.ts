"use server";

import { PROGRAMME, applicationStatus, closesAtDate } from "@/lib/config";
import { DOCUMENTS, FIELD_STEP, type ApplicationData } from "@/lib/form-definition";
import { declarationsDeclined, normalisePhone, validate, type Errors } from "@/lib/validate";
import { parseSaId, ageOn } from "@/lib/sa-id";
import { PREVIEW_MESSAGE, createApplication, isPreviewOnly, newReference, verifyUploads } from "@/lib/store";
import { notifyProgrammeTeam, sendApplicantConfirmation } from "@/lib/email";

export type SubmitResult =
  | { ok: true; reference: string }
  | { ok: false; message: string; errors?: Errors };

/** Accept only known fields, as strings or short string lists, with sensible length limits. */
function sanitise(input: unknown): ApplicationData | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const out: ApplicationData = {};
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    if (!(k in FIELD_STEP)) continue;
    if (typeof v === "string") out[k] = v.slice(0, 2000);
    else if (Array.isArray(v) && v.length <= 20 && v.every((x) => typeof x === "string")) out[k] = v.map((x) => x.slice(0, 200));
  }
  return out;
}

export async function submitApplication(input: ApplicationData): Promise<SubmitResult> {
  const now = new Date();
  if (applicationStatus(now) !== "open") {
    return { ok: false, message: "Applications for this round are closed." };
  }
  if (isPreviewOnly()) return { ok: false, message: PREVIEW_MESSAGE };

  const data = sanitise(input);
  if (!data) return { ok: false, message: "Your application could not be read. Please try again." };

  const closesAt = closesAtDate();
  const errors = validate(data, { closesAt, today: now });
  if (Object.keys(errors).length) {
    return { ok: false, message: "Some answers need attention. We’ve taken you to the first one.", errors };
  }

  const type = data.applicant_type as string;
  const disability = (data.disability as string) ?? "";
  const documents: Record<string, string> = {};
  for (const d of DOCUMENTS) {
    const v = data[d.key];
    if (d.applies(type as "business" | "individual", disability) && typeof v === "string" && v) documents[d.key] = v;
  }

  try {
    const bad = await verifyUploads(documents);
    if (bad.length) {
      const errs: Errors = Object.fromEntries(bad.map((k) => [k, "Please upload this document again."]));
      return { ok: false, message: "Some documents need to be uploaded again.", errors: errs };
    }

    const id = parseSaId(data.id_number as string, now);
    if (!id.valid) return { ok: false, message: "Please check your ID number.", errors: { id_number: id.reason } };

    const fullName = ((type === "business" ? data.rep_full_name : data.full_name) as string).trim();
    const email = (data.email as string).trim().toLowerCase();
    const answers = Object.fromEntries(Object.entries(data).filter(([k]) => !k.startsWith("doc_")));

    let reference = "";
    for (let attempt = 0; attempt < 5; attempt++) {
      reference = newReference(PROGRAMME.year);
      try {
        await createApplication({
          reference,
          applicantType: type,
          fullName,
          email,
          phone: normalisePhone(data.phone as string) ?? (data.phone as string),
          idNumber: (data.id_number as string).replace(/\s/g, ""),
          dateOfBirth: id.dateOfBirth.toISOString().slice(0, 10),
          ageAtClose: ageOn(id.dateOfBirth, closesAt),
          declinedDeclarations: declarationsDeclined(data),
          answers,
          documents,
        });
        break;
      } catch (e) {
        if (e instanceof Error && e.message === "duplicate-reference" && attempt < 4) continue;
        throw e;
      }
    }

    await Promise.all([
      sendApplicantConfirmation(email, fullName, reference),
      notifyProgrammeTeam(reference, fullName, type),
    ]);

    return { ok: true, reference };
  } catch (e) {
    if (e instanceof Error && e.message === "duplicate-id") {
      return {
        ok: false,
        message: `An application has already been submitted with this ID number for ${PROGRAMME.year}. If you need to make a change, please email ${PROGRAMME.contactEmail} and quote your reference number.`,
      };
    }
    console.error("[submit]", e);
    return {
      ok: false,
      message: `Something went wrong while saving your application. Please try again in a few minutes, or email ${PROGRAMME.contactEmail}.`,
    };
  }
}
