import { createHash, timingSafeEqual } from "node:crypto";
import { pushKey, sendReminders } from "@/lib/push";

const digest = (s: string) => createHash("sha256").update(s).digest();

/** Called every few minutes by a timer that knows CRON_SECRET. Sends whatever has come due. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const given = request.headers.get("authorization") ?? "";
  if (!secret || !timingSafeEqual(digest(given), digest(`Bearer ${secret}`))) return new Response("Not allowed", { status: 401 });
  if (!pushKey()) return Response.json({ error: "Reminders aren't set up" }, { status: 503 });
  return Response.json(await sendReminders(`https://${new URL(request.url).host}`));
}
