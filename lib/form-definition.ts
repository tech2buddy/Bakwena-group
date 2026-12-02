/**
 * Questions and options, taken from the GEYFSP 2027 Call for Applications (Sections 1–7).
 * Shared by the programme page, the form, server validation and the database.
 */

export type ApplicantType = "business" | "individual";

export const STEPS = [
  { key: "eligibility", label: "Eligibility" },
  { key: "details", label: "Your details" },
  { key: "housing", label: "Housing & equipment" },
  { key: "finance", label: "Financial readiness" },
  { key: "declarations", label: "Declarations" },
  { key: "documents", label: "Documents" },
  { key: "review", label: "Review & sign" },
] as const;
export type StepKey = (typeof STEPS)[number]["key"];

export const EDUCATION = [
  "ABET / No formal education",
  "Grade 12 only",
  "Nated courses (N4, N6, etc.)",
  "Diploma / Bachelor's degree",
  "Master's degree",
  "Doctorate",
] as const;

export const GENDER = ["Male", "Female", "Prefer not to say"] as const;

/** Section 3 — Poultry housing and equipment requirements. */
export const HOUSING_ITEMS = [
  { key: "h_structure", label: "Dry and waterproof poultry structure" },
  { key: "h_predator", label: "Predator-proof enclosure" },
  { key: "h_ventilation", label: "Proper ventilation and lighting" },
  { key: "h_lockable", label: "Lockable facility" },
  { key: "h_chick_feeders", label: "Chick feeders and drinkers" },
  { key: "h_heat", label: "Heat source for brooding" },
  { key: "h_bedding", label: "Bedding material" },
  { key: "h_layer_feeders", label: "Layer feeders and watering system" },
  { key: "h_water", label: "Access to clean water" },
] as const;

/** Section 4 — Sources of income. */
export const INCOME_SOURCES = [
  "Full salaried income",
  "Self-employed",
  "Business income",
  "Social grant",
  "Pension",
  "Family allowance",
  "Student allowance",
  "Other",
] as const;

/** Section 5 — Declaration and commitment. */
export const DECLARATIONS = [
  {
    key: "d_5_1",
    ref: "5.1",
    title: "Training",
    text: "I undertake and agree to attend and actively participate in all poultry farming, biosecurity, business management and related training programmes conducted, facilitated or organised by Bakwena Poultry and Livestock Farming and/or its affiliated partners, as may reasonably be required from time to time.",
  },
  {
    key: "d_5_2",
    ref: "5.2",
    title: "Monitoring and inspection",
    text: "I consent to and undertake to reasonably facilitate monitoring, evaluation, audit and inspection visits by authorised representatives of Bakwena Poultry and Livestock Farming and/or its affiliated partners during reasonable hours, to assess compliance with programme requirements, animal welfare standards, biosecurity measures and project performance.",
  },
  {
    key: "d_5_3",
    ref: "5.3",
    title: "Use of birds",
    text: "I undertake to use all birds provided under this programme solely for lawful poultry production, income-generating and business purposes, and not to sell, transfer, donate, slaughter, consume or otherwise dispose of any birds in a manner inconsistent with the objectives of the programme without the prior written consent of Bakwena Poultry and Livestock Farming.",
  },
  {
    key: "d_5_4",
    ref: "5.4",
    title: "Records",
    text: "I undertake to establish, maintain and preserve accurate and up-to-date production and business records — including livestock inventories, mortality rates, feed consumption, vaccination records, sales, expenses and income — and to make them available to Bakwena Poultry and Livestock Farming and/or its authorised representatives on request.",
  },
  {
    key: "d_5_5",
    ref: "5.5",
    title: "Biosecurity",
    text: "I will maintain and consistently implement appropriate biosecurity measures, including footbaths, approved disinfectants, visitor access controls, and the safe disposal of mortalities, waste and other potentially contaminated materials.",
  },
] as const;

export type DocumentDef = {
  key: string;
  ref: string;
  label: string;
  note?: string;
  /** Whether the document is required for this applicant. */
  required: (type: ApplicantType | "", disability: string) => boolean;
  /** Whether the upload slot is shown at all. */
  applies: (type: ApplicantType | "", disability: string) => boolean;
};

const always = () => true;
const isBusiness = (t: ApplicantType | "") => t === "business";
const isIndividual = (t: ApplicantType | "") => t === "individual";

/** Section 7 — Checklist. */
export const DOCUMENTS: DocumentDef[] = [
  { key: "doc_cv", ref: "7.1", label: "Comprehensive CV", required: always, applies: always },
  { key: "doc_references", ref: "7.2", label: "Two contactable references", note: "A document with the names and contact details of two referees.", required: always, applies: always },
  { key: "doc_id", ref: "7.3", label: "Certified copy of ID", note: "Certified within the last 3 months.", required: always, applies: always },
  { key: "doc_business_reg", ref: "7.4", label: "Business registration documents", note: "Registered businesses only.", required: (t) => isBusiness(t), applies: (t) => isBusiness(t) },
  { key: "doc_tax", ref: "7.5", label: "Tax registration documents", note: "Registered businesses only.", required: (t) => isBusiness(t), applies: (t) => isBusiness(t) },
  { key: "doc_site_address", ref: "7.6", label: "Proof of address where the chicks will be raised", required: always, applies: always },
  { key: "doc_education", ref: "7.7", label: "Proof of education", note: "Certified copies of qualifications.", required: (t) => isIndividual(t), applies: always },
  { key: "doc_business_address", ref: "7.8", label: "Proof of business address", note: "Registered businesses only.", required: (t) => isBusiness(t), applies: (t) => isBusiness(t) },
  { key: "doc_personal_address", ref: "7.9", label: "Proof of address (individual)", required: (t) => isIndividual(t), applies: (t) => isIndividual(t) },
  { key: "doc_disability", ref: "7.10", label: "Proof of disability", note: "Only if you indicated a disability.", required: (t, d) => isIndividual(t) && d === "yes", applies: (t, d) => isIndividual(t) && d === "yes" },
];

/** Every field the form collects. Values are strings, except multi-selects (string[]) and uploads (upload ids). */
export type ApplicationData = Record<string, string | string[]>;

export const FIELD_STEP: Record<string, StepKey> = {
  citizen: "eligibility",
  resident: "eligibility",
  poultry_interest: "eligibility",
  id_number: "eligibility",
  applicant_type: "details",
  email: "details",
  phone: "details",
  business_name: "details",
  trading_as: "details",
  business_reg_number: "details",
  sars_tax_number: "details",
  business_address: "details",
  business_city: "details",
  business_postal_code: "details",
  business_poultry_active: "details",
  rep_full_name: "details",
  rep_designation: "details",
  full_name: "details",
  address: "details",
  city: "details",
  postal_code: "details",
  education: "details",
  gender: "details",
  disability: "details",
  poultry_active: "details",
  ...Object.fromEntries(HOUSING_ITEMS.map((h) => [h.key, "housing" as StepKey])),
  can_afford: "finance",
  income_sources: "finance",
  income_other: "finance",
  ...Object.fromEntries(DECLARATIONS.map((d) => [d.key, "declarations" as StepKey])),
  ...Object.fromEntries(DOCUMENTS.map((d) => [d.key, "documents" as StepKey])),
  sign_name: "review",
  sign_designation: "review",
  confirm_true: "review",
  confirm_popia: "review",
};
