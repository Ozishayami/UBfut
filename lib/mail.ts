import "server-only";

// Resend sends the sign-in codes. Without a key sign-up stays closed.
const key = () => process.env.RESEND_API_KEY;
const from = () => process.env.MAIL_FROM;
export const mailReady = () => !!key() && !!from();

export async function sendMail(to: string, subject: string, text: string) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: from(), to, subject, text }),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  // The reply can repeat the address, so only the status is logged.
  if (!res.ok) throw new Error(`Resend: ${res.status}`);
}
