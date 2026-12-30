import "server-only";

const API = "https://api.paystack.co";
const key = () => process.env.PAYSTACK_SECRET_KEY;

/** Without a key nothing can be charged, so paid features stay closed. */
export const paymentsReady = () => !!key();

async function call<T>(path: string, body?: object): Promise<T> {
  const res = await fetch(API + path, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Bearer ${key()}`, "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  const reply = (await res.json()) as { status: boolean; message: string; data: T };
  if (!res.ok || !reply.status) throw new Error(`Paystack ${path.split("/").slice(0, 3).join("/")}: ${res.status} ${reply.message}`);
  return reply.data;
}

/** Starts a payment and returns the page to pay on. Amounts are in naira; Paystack counts kobo. */
export async function startPayment(p: { reference: string; email: string; naira: number; returnTo: string }) {
  const data = await call<{ authorization_url: string }>("/transaction/initialize", { reference: p.reference, email: p.email, amount: p.naira * 100, currency: "NGN", callback_url: p.returnTo });
  return data.authorization_url;
}

/** What Paystack says about a payment. Never trust the amount or status from anywhere else. */
export async function checkPayment(reference: string) {
  const data = await call<{ status: string; reference: string; amount: number; currency: string; paid_at?: string | null; paidAt?: string | null }>(`/transaction/verify/${encodeURIComponent(reference)}`);
  return { paid: data.status === "success" && data.reference === reference && data.currency === "NGN", naira: data.amount / 100, at: data.paid_at ?? data.paidAt ?? null };
}
