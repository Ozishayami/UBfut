import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { settleOrder } from "@/lib/elections";

/** Where Paystack sends people after paying. */
export async function GET(request: NextRequest) {
  const reference = request.nextUrl.searchParams.get("reference") ?? "";
  let state: string = "waiting";
  try {
    state = await settleOrder(reference);
  } catch (e) {
    // The webhook will count it once Paystack can be reached.
    console.error(e);
  }
  redirect(`/best-xi?payment=${state}`);
}
