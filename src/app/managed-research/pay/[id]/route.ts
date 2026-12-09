import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { researchOffers } from "@/lib/managed-research";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const parsed = z.uuid().safeParse((await params).id);
  if (!parsed.success) return new NextResponse("Pilot request not found.", { status: 404 });

  const order = await db.managedResearchOrder.findFirst({
    where: { id: parsed.data, offer: "pilot", reviewedAt: null },
    select: { id: true },
  });
  if (!order) return new NextResponse("Pilot request not found or already reviewed.", { status: 404 });

  return new NextResponse(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Pay for your Meridian pilot</title>
  <style>
    body { background: #0a0514; color: #f2ede3; font: 16px system-ui,sans-serif; margin: 0; }
    main { max-width: 36rem; padding: 2rem; margin: 6vh auto; }
    h1 { font-family: Georgia,serif; }
    a { color: #c6b4ea; }
    code { overflow-wrap: anywhere; }
    form { margin: 1.5rem 0; }
  </style>
</head>
<body>
  <main>
    <a href="/#managed-research">Back to Meridian</a>
    <h1>Pay for your Meridian pilot</h1>
    <p>${researchOffers.pilot.price} for ${researchOffers.pilot.prospects} named prospects</p>
    <p>Request reference <code>${parsed.data}</code></p>
    <p>Use the same email address you entered on your request. Meridian verifies your payment before fulfillment.</p>
    <form><script src="https://checkout.razorpay.com/v1/payment-button.js" data-payment_button_id="pl_U9sjgol2E3vj7R" async></script></form>
    <p>If the button is unavailable, Meridian can follow up using the email on your request.</p>
  </main>
</body>
</html>`, { headers: {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "private, no-store",
    "X-Robots-Tag": "noindex, nofollow",
    "Referrer-Policy": "no-referrer",
  } });
}
