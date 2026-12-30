import { settleOrder } from "@/lib/elections";

/**
 * Paystack calls this after a payment, so votes count even if the voter closed the page.
 * Nothing in the message is believed: it only prompts us to ask Paystack about that order,
 * so a forged one can't add votes and there is no signature to keep up with.
 */
export async function POST(request: Request) {
  const event = (await request.json().catch(() => null)) as { event?: unknown; data?: { reference?: unknown } } | null;
  const reference = event?.data?.reference;
  // If this throws, Paystack gets a 500 and tries again.
  if (event?.event === "charge.success" && typeof reference === "string") await settleOrder(reference);
  return new Response("OK");
}
