/**
 * Admin view model: statuses, the screening score and the shapes the dashboard renders.
 * Safe to import from client components (no secrets, no server code).
 */
import { DECLARATIONS, DOCUMENTS, HOUSING_ITEMS, type ApplicantType } from "@/lib/form-definition";

export const STATUSES = [
  { key: "submitted", label: "New", hint: "Not yet reviewed" },
  { key: "under_review", label: "In review", hint: "Being assessed" },
  { key: "shortlisted", label: "Shortlisted", hint: "Through to the final selection" },
  { key: "approved", label: "Selected", hint: "Chosen as a beneficiary" },
  { key: "unsuccessful", label: "Not selected", hint: "Not chosen this round" },
  { key: "withdrawn", label: "Withdrawn", hint: "Withdrawn by the applicant" },
] as const;
export type Status = (typeof STATUSES)[number]["key"];
export const STATUS_LABEL = Object.fromEntries(STATUSES.map((s) => [s.key, s.label])) as Record<Status, string>;
export const isStatus = (s: unknown): s is Status => STATUSES.some((x) => x.key === s);

export type Answers = Record<string, string | string[] | undefined>;

export type ScoreCheck = { key: string; label: string; detail: string; value: number; weight: number };

/**
 * Screening score out of 100: a guide to help sort applications, never a decision.
 * Housing and equipment 40, can fund running costs 20, all declarations accepted 20, documents 20.
 */
export function screeningScore(input: {
  answers: Answers;
  declined: string[];
  docsRequired: number;
  docsProvided: number;
}): { score: number; checks: ScoreCheck[] } {
  const a = input.answers;
  const housingYes = HOUSING_ITEMS.filter((h) => a[h.key] === "yes").length;
  const declarationsOk = DECLARATIONS.length - input.declined.length;
  const docs = input.docsRequired ? Math.min(input.docsProvided, input.docsRequired) / input.docsRequired : 1;
  const checks: ScoreCheck[] = [
    { key: "housing", label: "Housing and equipment", detail: `${housingYes} of ${HOUSING_ITEMS.length} in place`, value: housingYes / HOUSING_ITEMS.length, weight: 40 },
    { key: "finance", label: "Can fund running costs", detail: a.can_afford === "yes" ? "Yes" : "No", value: a.can_afford === "yes" ? 1 : 0, weight: 20 },
    { key: "declarations", label: "Declarations accepted", detail: `${declarationsOk} of ${DECLARATIONS.length}`, value: declarationsOk / DECLARATIONS.length, weight: 20 },
    { key: "documents", label: "Required documents", detail: `${Math.min(input.docsProvided, input.docsRequired)} of ${input.docsRequired}`, value: docs, weight: 20 },
  ];
  const score = Math.round(checks.reduce((t, c) => t + c.value * c.weight, 0));
  return { score, checks };
}

export function requiredDocuments(type: string, disability: string) {
  return DOCUMENTS.filter((d) => d.required(type as ApplicantType, disability));
}

export type ApplicationSummary = {
  reference: string;
  name: string;
  type: "business" | "individual";
  businessName: string;
  email: string;
  phone: string;
  city: string;
  gender: string;
  age: number;
  status: Status;
  submittedAt: string;
  score: number;
  housing: number;
  canAfford: boolean;
  declined: number;
  docsProvided: number;
  docsRequired: number;
  docsVerified: number;
};

export type DocumentItem = {
  uploadId: string;
  key: string;
  ref: string;
  label: string;
  contentType: string;
  size: number;
  originalName: string;
  verified: boolean | null;
  verifiedBy: string | null;
  verifiedAt: string | null;
};

export type ActivityItem = {
  at: string;
  actor: string;
  action: "submitted" | "status" | "note" | "document";
  text: string;
  from?: Status;
  to?: Status;
};

export type ApplicationDetail = ApplicationSummary & {
  idNumber: string;
  dateOfBirth: string;
  answers: Answers;
  declinedRefs: string[];
  documents: DocumentItem[];
  missingDocuments: { key: string; ref: string; label: string }[];
  checks: ScoreCheck[];
  activity: ActivityItem[];
};
