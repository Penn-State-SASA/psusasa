import type { MembershipFormCopy } from "../../sanity/lib/types";

export type MembershipType = "regular" | "transfer";

export function isMembershipType(value: unknown): value is MembershipType {
  return value === "regular" || value === "transfer";
}

// Last-resort fallback if Sanity is ever unreachable.
export const FALLBACK_PRICE_CENTS = 3500;

function validCents(cents: unknown): number | null {
  return typeof cents === "number" && cents >= 50 ? Math.round(cents) : null;
}

// Shared by the join form (what it displays) and /api/create-payment-intent
// (what it actually charges), so the two can't drift apart. Transfer students
// fall back to the regular price when no transfer price is set in Studio.
export function membershipBasePriceCents(
  copy: MembershipFormCopy | null | undefined,
  type: MembershipType
): number {
  const regular = validCents(copy?.priceCents) ?? FALLBACK_PRICE_CENTS;
  if (type === "transfer") {
    return validCents(copy?.membershipTypes?.transferPriceCents) ?? regular;
  }
  return regular;
}
