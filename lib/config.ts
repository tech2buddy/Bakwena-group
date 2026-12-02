/**
 * Programme settings for the current GEYFSP round.
 * Source: "GEYFSP 1st Call for Applications 2027" (client PDF).
 * Change these values (or the matching environment variables) for future rounds.
 */
export const PROGRAMME = {
  name: "Gauteng Emerging Young Farmers Support Programme",
  short: "GEYFSP",
  year: 2027,
  round: "1st Call for Applications",
  /** Applications close at the end of 15 January 2027, South African time (UTC+2). */
  closesAt: process.env.GEYFSP_CLOSES_AT ?? "2027-01-15T23:59:59+02:00",
  /** Optional opening time; empty means applications are already open. */
  opensAt: process.env.GEYFSP_OPENS_AT ?? "",
  maxAge: 35,
  beneficiaries: 10,
  contactEmail: "info@bakwenagroup.co.za",
  partners: [
    "Bakwena Poultry and Livestock Farming (Pty) Ltd",
    "Ekurhuleni Youth Farmers Association (NPO)",
  ],
} as const;

export function closesAtDate(): Date {
  return new Date(PROGRAMME.closesAt);
}

export function applicationStatus(now: Date): "not-open" | "open" | "closed" {
  if (PROGRAMME.opensAt && now < new Date(PROGRAMME.opensAt)) return "not-open";
  return now <= closesAtDate() ? "open" : "closed";
}

/** e.g. "15 January 2027" — formatted in South African time. */
export function formatDate(d: Date): string {
  return new Intl.DateTimeFormat("en-ZA", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Africa/Johannesburg",
  }).format(d);
}

/** Upload rules for supporting documents. */
export const UPLOADS = {
  maxBytes: 5 * 1024 * 1024,
  types: {
    "application/pdf": "pdf",
    "image/jpeg": "jpg",
    "image/png": "png",
  } as Record<string, string>,
} as const;
