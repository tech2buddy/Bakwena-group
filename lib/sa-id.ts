/**
 * South African ID number checks.
 * Format: YYMMDD SSSS C A Z
 *   YYMMDD  date of birth
 *   SSSS    sequence (0000–4999 female, 5000–9999 male)
 *   C       citizenship: 0 = SA citizen, 1 = permanent resident (2 = refugee on newer IDs)
 *   A       historical digit (usually 8)
 *   Z       Luhn check digit over the first 12 digits
 */

export type SaIdResult =
  | { valid: false; reason: string }
  | { valid: true; dateOfBirth: Date; citizen: boolean; citizenshipDigit: number };

function luhnValid(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return sum % 10 === 0;
}

export function parseSaId(input: string, today: Date = new Date()): SaIdResult {
  const id = (input ?? "").replace(/\s+/g, "");
  if (!/^\d{13}$/.test(id)) return { valid: false, reason: "An ID number has exactly 13 digits." };
  if (!luhnValid(id)) return { valid: false, reason: "This ID number is not valid. Please check each digit." };

  const yy = Number(id.slice(0, 2));
  const mm = Number(id.slice(2, 4));
  const dd = Number(id.slice(4, 6));
  const currentYY = today.getUTCFullYear() % 100;
  const year = yy <= currentYY ? 2000 + yy : 1900 + yy;
  const dob = new Date(Date.UTC(year, mm - 1, dd));
  if (mm < 1 || mm > 12 || dob.getUTCMonth() !== mm - 1 || dob.getUTCDate() !== dd) {
    return { valid: false, reason: "The date of birth in this ID number is not valid." };
  }
  if (dob > today) return { valid: false, reason: "The date of birth in this ID number is in the future." };

  const citizenshipDigit = Number(id[10]);
  if (citizenshipDigit > 2) return { valid: false, reason: "This ID number is not valid. Please check each digit." };
  return { valid: true, dateOfBirth: dob, citizen: citizenshipDigit === 0, citizenshipDigit };
}

/** Whole years of age on a given date. */
export function ageOn(dob: Date, on: Date): number {
  let age = on.getUTCFullYear() - dob.getUTCFullYear();
  const beforeBirthday =
    on.getUTCMonth() < dob.getUTCMonth() ||
    (on.getUTCMonth() === dob.getUTCMonth() && on.getUTCDate() < dob.getUTCDate());
  if (beforeBirthday) age--;
  return age;
}
