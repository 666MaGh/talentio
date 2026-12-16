import type Stripe from "stripe";
import { eventCustomerId, syncBillingCustomer } from "@/lib/billing-sync.server";
import logger from "@/lib/logger";
import { getStripe } from "@/lib/stripe";

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !process.env.STRIPE_SECRET_KEY) return new Response("Billing is not configured", { status: 503 });
  const signature = request.headers.get("stripe-signature");
  if (!signature) return new Response("Missing signature", { status: 400 });

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(await request.text(), signature, secret);
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }
  const customerId = eventCustomerId(event);
  if (customerId) {
    try {
      await syncBillingCustomer(customerId);
    } catch (error) {
      logger.error({ err: error, eventId: event.id }, "Stripe subscription sync failed");
      return new Response("Retry subscription sync", { status: 503 });
    }
  }
  return new Response(null, { status: 204 });
}
