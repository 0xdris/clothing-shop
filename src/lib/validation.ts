// Checkout validation. Runs on the server, because client-side checks can be bypassed.
export interface CheckoutInput {
  fullName: string;
  phone: string;
  deliveryAddress: string;
}

export type ValidationResult =
  | { ok: true; value: CheckoutInput }
  | { ok: false; errors: Partial<Record<keyof CheckoutInput, string>> };

// Accepts 080..., 070... style numbers (11 digits) or +234 / 234 followed by 10 digits.
// We keep the number in one canonical form so the admin can search it reliably.
export function normalisePhone(raw: string): string | null {
  const digits = raw.replace(/[\s()-]/g, "");
  if (/^0\d{10}$/.test(digits)) return "+234" + digits.slice(1);
  if (/^\+?234\d{10}$/.test(digits)) return "+" + digits.replace(/^\+/, "");
  return null;
}

export function validateCheckout(input: Partial<CheckoutInput>): ValidationResult {
  const errors: Partial<Record<keyof CheckoutInput, string>> = {};
  const fullName = (input.fullName ?? "").trim();
  const address = (input.deliveryAddress ?? "").trim();
  const phone = normalisePhone(input.phone ?? "");

  if (fullName.length < 2) errors.fullName = "Enter the name the parcel should go to.";
  if (!phone) errors.phone = "Enter a Nigerian number, like 0801 234 5678.";
  if (address.length < 10) errors.deliveryAddress = "Enter a full delivery address, including the area.";

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { fullName, phone: phone!, deliveryAddress: address } };
}

// Descriptions for pieces, sets and bundles. Plain text only: React escapes it when it
// is shown, so no markup can get through. Line breaks are kept; runs of blank lines
// are collapsed.
export const MAX_DESCRIPTION_LENGTH = 600;

export function cleanDescription(raw: unknown): { ok: true; value: string } | { ok: false; error: string } {
  const value = String(raw ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (value.length > MAX_DESCRIPTION_LENGTH) {
    return { ok: false, error: `Keep the description under ${MAX_DESCRIPTION_LENGTH} characters (it has ${value.length}).` };
  }
  return { ok: true, value };
}
