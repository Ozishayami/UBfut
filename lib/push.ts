import "server-only";
import { sendNotification } from "web-push";
import { getLeague, queryLeague, usingSampleData } from "./data";
import { getSql } from "./db";
import { noticesAt, wants, type Follower } from "./notices";

export type Address = { endpoint: string; p256dh: string; auth: string };

/** The key browsers need to sign up, or null while reminders aren't set up. */
export const pushKey = () => (process.env.VAPID_PRIVATE_KEY && process.env.VAPID_PUBLIC_KEY && !usingSampleData() ? process.env.VAPID_PUBLIC_KEY : null);

// The server calls whatever address a browser gives it, so only the browsers' own services are allowed.
const SERVICES = [/^fcm\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/, /\.push\.apple\.com$/];
export function validAddress(a: Address) {
  if (![a.endpoint, a.p256dh, a.auth].every((v) => typeof v === "string" && v.length > 0 && v.length < 1000)) return false;
  if (Buffer.from(a.p256dh, "base64url").length !== 65 || Buffer.from(a.auth, "base64url").length !== 16) return false;
  const url = URL.parse(a.endpoint);
  return url?.protocol === "https:" && !url.port && !url.username && SERVICES.some((s) => s.test(url.hostname));
}

/** What a phone follows and has asked to be reminded of. */
export async function followedBy(device: string | null): Promise<{ faculties: string[]; matches: string[] }> {
  if (!device || usingSampleData()) return { faculties: [], matches: [] };
  const db = getSql();
  const [faculties, matches] = await Promise.all([
    db<{ teamId: string }[]>`select team_id from follows where device = ${device}`,
    db<{ matchId: string }[]>`select match_id from reminders where device = ${device}`,
  ]);
  return { faculties: faculties.map((f) => f.teamId), matches: matches.map((m) => m.matchId) };
}

/** How many to send at once. */
const BATCH = 50;

/** Sends everything due. Safe to run at any time, or twice at once: each notice is claimed before it is sent. */
export async function sendReminders(site: string) {
  const db = getSql();
  const now = new Date();
  const league = await queryLeague(db);
  const notices = noticesAt(league, now);
  await db`delete from notices where at < now() - interval '60 days'`;
  if (!notices.length) return { sent: 0, failed: 0 };
  const [devices, follows, reminders] = await Promise.all([
    db<(Address & { device: string })[]>`select device, endpoint, p256dh, auth from push_devices`,
    db<{ device: string; teamId: string; at: Date }[]>`select device, team_id, at from follows`,
    db<{ device: string; matchId: string; at: Date }[]>`select device, match_id, at from reminders`,
  ]);
  const followers = new Map(devices.map((d) => [d.device, { ...d, faculties: [], matches: [] } as Address & Follower]));
  for (const f of follows) followers.get(f.device)?.faculties.push({ id: f.teamId, since: f.at.toISOString() });
  for (const r of reminders) followers.get(r.device)?.matches.push({ id: r.matchId, since: r.at.toISOString() });
  const due = [...followers.values()].flatMap((to) => notices.filter((n) => wants(to, n, league)).map((notice) => ({ to, notice })));

  let sent = 0;
  let failed = 0;
  const send = async ({ to, notice }: (typeof due)[number]) => {
    const claim = { device: to.device, matchId: notice.match.id, kind: notice.kind };
    const [claimed] = await db`insert into notices ${db(claim)} on conflict do nothing returning 1`;
    if (!claimed) return;
    try {
      await sendNotification(
        { endpoint: to.endpoint, keys: { p256dh: to.p256dh, auth: to.auth } },
        JSON.stringify({ title: notice.title, body: notice.body, url: `/matches/${notice.match.id}` }),
        {
          vapidDetails: { subject: site, publicKey: process.env.VAPID_PUBLIC_KEY!, privateKey: process.env.VAPID_PRIVATE_KEY! },
          TTL: Math.max(60, Math.round((Date.parse(notice.until) - now.getTime()) / 1000)),
          urgency: "high",
          timeout: 10_000,
        },
      );
      sent++;
    } catch (e) {
      failed++;
      const status = (e as { statusCode?: number }).statusCode;
      // The browser has turned notifications off or thrown the address away.
      if (status === 404 || status === 410) await db`delete from push_devices where device = ${to.device} and endpoint = ${to.endpoint}`;
      else {
        console.error(`Reminder failed: ${status ?? (e as Error).message}`);
        // Let the next run try again.
        await db`delete from notices where device = ${claim.device} and match_id = ${claim.matchId} and kind = ${claim.kind}`;
      }
    }
  };
  for (let i = 0; i < due.length; i += BATCH) await Promise.all(due.slice(i, i + BATCH).map(send));
  return { sent, failed };
}

/** Whether this faculty or match can be followed. */
export async function canFollow(kind: "faculty" | "match", id: string) {
  const league = await getLeague();
  return kind === "faculty" ? league.teams.some((t) => t.id === id && !t.facultyId) : league.matches.some((m) => m.id === id && (m.status === "scheduled" || m.status === "postponed"));
}
