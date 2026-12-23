import Stripe from "stripe";
import { NextRequest, NextResponse } from "next/server";
import { sanityFetchSingle } from "../../../../sanity/lib/client";
import { membershipFormCopyQuery } from "../../../../sanity/lib/queries";
import type { MembershipFormCopy } from "../../../../sanity/lib/types";
import { computeCardFee } from "@/lib/fees";
import { isMembershipType, membershipBasePriceCents } from "@/lib/membershipPrice";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    const {
      firstName,
      lastName,
      psuEmail,
      phone,
      year,
      membershipType,
      major,
      hometown,
      gender,
      religion,
      identity,
      generation,
      instagram,
    } = body;

    if (!isMembershipType(membershipType)) {
      return NextResponse.json(
        { error: "Invalid membership type. Please go back and select one." },
        { status: 400 }
      );
    }

    const copy = await sanityFetchSingle<MembershipFormCopy>(
      membershipFormCopyQuery
    );

    // Re-derived server-side from Studio rather than trusting the client.
    const baseAmount = membershipBasePriceCents(copy, membershipType);

    // Add a card-processing surcharge so SASA nets the full membership price.
    const { feeCents, totalCents: amount } = computeCardFee(baseAmount);

    const metadata: Record<string, string> = {
      purchaseType: "membership",
      firstName: String(firstName ?? "").slice(0, 500),
      lastName: String(lastName ?? "").slice(0, 500),
      psuEmail: String(psuEmail ?? "").slice(0, 500),
      phone: String(phone ?? "").slice(0, 500),
      year: String(year ?? "").slice(0, 500),
      membershipType,
      // Fixed strings, not the Studio labels: this lands in the Members
      // table's "Membership Type" column.
      membershipTier: membershipType === "transfer" ? "Transfer Student" : "Regular",
      amountPaidCents: String(amount),
      baseAmountCents: String(baseAmount),
      cardFeeCents: String(feeCents),
      major: String(major ?? "").slice(0, 500),
      hometown: String(hometown ?? "").slice(0, 500),
      gender: String(gender ?? "").slice(0, 500),
      religion: String(religion ?? "").slice(0, 500),
      identity: String(identity ?? "").slice(0, 500),
      generation: String(generation ?? "").slice(0, 500),
      instagram: String(instagram ?? "").slice(0, 500),
    };

    const paymentIntent = await stripe.paymentIntents.create({
      amount,
      currency: "usd",
      metadata,
      receipt_email: psuEmail ?? undefined,
      description: "SASA Membership — Penn State South Asian Student Association",
      // Lets Stripe surface every payment method enabled in the Dashboard
      // (Apple Pay, Google Pay, etc.) inside the Payment Element on its
      // own, instead of only ever offering a plain card field.
      automatic_payment_methods: { enabled: true },
    });

    return NextResponse.json({ clientSecret: paymentIntent.client_secret });
  } catch (err) {
    console.error("Payment intent error:", err);
    return NextResponse.json(
      { error: "Failed to initialize payment" },
      { status: 500 }
    );
  }
}
