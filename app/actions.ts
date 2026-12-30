"use server";
import { randomUUID } from "node:crypto";
import { refresh } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { Result } from "@/app/admin/actions";
import { MAX_VOTES, SPOTS, VOTE_PRICE } from "@/lib/best-xi";
import { getPitch } from "@/lib/bookings";
import { getLeague, usingSampleData } from "@/lib/data";
import { dayKey, dayLabel, isDay, shiftDay } from "@/lib/days";
import { getSql } from "@/lib/db";
import { knownDevice, rememberDevice } from "@/lib/device";
import { teamOf } from "@/lib/football";
import { canFollow, pushKey, validAddress, type Address } from "@/lib/push";
import { paymentsReady, startPayment } from "@/lib/paystack";
import { slots } from "@/lib/schedule";
import { DAYS_AHEAD, hourLabel, phoneNumber } from "@/lib/slots";

// Anyone can send these, so every value is checked here and nothing happens until staff say so.

/** Open requests one phone number may have at a time. */
const PER_PHONE = 3;
/** Stops a flood of junk from filling a table; staff clear requests as they answer them. */
const OPEN_REQUESTS = 300;

const reader = (form: FormData) => (key: string) => String(form.get(key) ?? "").trim();
/** Who is asking, or what they need to fix. */
function person(field: ReturnType<typeof reader>): { name: string; phone: string; error?: undefined } | { error: string } {
  const [name, phone] = [field("name"), phoneNumber(field("phone"))];
  if (!name || name.length > 80) return { error: "Enter your name, up to 80 characters." };
  if (!phone) return { error: "Enter a Nigerian phone number, such as 0803 123 4567." };
  return { name, phone };
}

export async function requestBooking(_: Result, form: FormData): Promise<Result> {
  const field = reader(form);
  // People never see this field; bots fill it in.
  if (field("website")) return { done: "Request sent." };
  const [day, home, away] = [field("day"), field("home"), field("away")];
  const hour = field("hour") === "" ? NaN : Number(field("hour"));
  const today = dayKey(new Date());
  if (!isDay(day) || day < today || day >= shiftDay(today, DAYS_AHEAD)) return { error: `Choose a day in the next ${DAYS_AHEAD} days.` };
  if (Number.isNaN(hour)) return { error: "Choose a time." };
  if (!home || !away || home.length > 40 || away.length > 40) return { error: "Name both teams, in up to 40 characters each." };
  if (home.toLowerCase() === away.toLowerCase()) return { error: "Give the two teams different names." };
  const who = person(field);
  if (who.error !== undefined) return who;
  if (usingSampleData()) return { error: "This is the sample version, so nothing was booked or charged." };
  try {
    const pitch = await getPitch();
    if (!pitch) return { error: "The pitch isn’t open for booking right now." };
    const slot = slots(pitch, day, (await getLeague()).matches, new Date()).find((s) => s.hour === hour);
    if (slot?.state !== "free") return { error: "That time has just gone. Choose another." };
    const sql = getSql();
    const [open] = await sql<{ total: number; mine: number; same: number }[]>`
      select count(*)::int as total, count(*) filter (where phone = ${who.phone})::int as mine,
        count(*) filter (where phone = ${who.phone} and day = ${day} and hour = ${hour})::int as same
      from bookings where status = 'requested' and day >= ${today}`;
    if (open.same) return { error: "You’ve already asked for this time. Staff will get back to you." };
    if (open.mine >= PER_PHONE) return { error: `You already have ${PER_PHONE} requests waiting. Staff need to answer those first.` };
    if (open.total >= OPEN_REQUESTS) return { error: "Too many requests are waiting right now. Try again tomorrow." };
    await sql`insert into bookings ${sql({ day, hour, home, away, ...who, price: pitch.price, device: await rememberDevice() })}`;
    refresh();
    return { done: `Request sent for ${dayLabel(day, today)} at ${hourLabel(hour)}. It isn’t booked until staff call ${who.phone} to confirm it and arrange payment.` };
  } catch (e) {
    console.error(e);
    return { error: "That wasn’t sent. Check your connection and try again." };
  }
}

export async function requestPostponement(_: Result, form: FormData): Promise<Result> {
  const field = reader(form);
  if (field("website")) return { done: "Request sent." };
  const who = person(field);
  if (who.error !== undefined) return who;
  const reason = field("reason");
  if (!reason || reason.length > 300) return { error: "Give the reason, in up to 300 characters." };
  const preferred = new Date(field("when"));
  if (Number.isNaN(preferred.getTime()) || preferred <= new Date()) return { error: "Choose a time you’d prefer." };
  if (usingSampleData()) return { error: "This is the sample version, so nothing was sent." };
  try {
    const league = await getLeague();
    const match = league.matches.find((m) => m.id === field("matchId"));
    if (match?.status !== "scheduled") return { error: "Only a match that hasn’t started can be postponed." };
    const teamId = [match.homeTeamId, match.awayTeamId].find((id) => id === field("teamId"));
    if (!teamId) return { error: "Choose your team." };
    const sql = getSql();
    const [open] = await sql<{ total: number; same: number }[]>`
      select count(*)::int as total, count(*) filter (where phone = ${who.phone} and match_id = ${match.id})::int as same
      from postponements where status = 'requested'`;
    if (open.same) return { error: "You’ve already asked about this match. Staff will get back to you." };
    if (open.total >= OPEN_REQUESTS) return { error: "Too many requests are waiting right now. Call the sports office instead." };
    await sql`insert into postponements ${sql({ matchId: match.id, team: teamOf(league, teamId).name, ...who, reason, preferred, device: await rememberDevice() })}`;
    refresh();
    return { done: "Request sent. The match stays as it is unless staff approve it." };
  } catch (e) {
    console.error(e);
    return { error: "That wasn’t sent. Check your connection and try again." };
  }
}

/** Payments one phone may start in an hour without finishing. */
const UNFINISHED = 20;

/** Records what someone wants to vote for, then sends them to pay. Nothing counts until Paystack confirms it. */
export async function buyVotes(_: Result, form: FormData): Promise<Result> {
  const field = reader(form);
  const electionId = field("electionId");
  const choices = SPOTS.map(({ slot }) => ({ slot, nomineeId: field(`slot${slot}`) })).filter((c) => c.nomineeId);
  const quantity = Number(field("quantity"));
  const email = field("email");
  if (!choices.length) return { error: "Choose at least one player." };
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_VOTES) return { error: `Votes for each player must be from 1 to ${MAX_VOTES}.` };
  if (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter your email address. Your receipt goes there." };
  if (usingSampleData()) return { error: "This is the sample version, so nothing is charged and no votes are counted." };
  if (!paymentsReady()) return { error: "Payment isn’t connected yet, so voting can’t be used." };
  let checkout: string;
  try {
    const device = await rememberDevice();
    const id = `xi-${randomUUID()}`;
    const amount = choices.length * quantity * VOTE_PRICE;
    const problem = await getSql().begin(async (tx) => {
      const [election] = await tx`select 1 from elections where id = ${electionId} and opens_at <= now() and closes_at > now()`;
      if (!election) return "Voting has closed.";
      const [{ count }] = await tx`select count(*)::int as count from vote_orders where device = ${device} and status = 'pending' and created_at > now() - interval '1 hour'`;
      if (count >= UNFINISHED) return "You’ve started a lot of payments without finishing them. Try again in an hour.";
      await tx`insert into vote_orders ${tx({ id, electionId, quantity, amount, device })}`;
      await tx`insert into votes ${tx(choices.map((c) => ({ ...c, electionId, orderId: id })))}`;
    });
    if (problem) return { error: problem };
    // Next has already checked that this matches the site's own address.
    const origin = (await headers()).get("origin");
    checkout = await startPayment({ reference: id, email, naira: amount, returnTo: `${origin}/best-xi/paid` });
  } catch (e) {
    // A choice that isn't a nominee for that place.
    if ((e as { code?: string }).code === "23503") return { error: "Those nominees have changed. Reload and choose again." };
    console.error(e);
    return { error: "Payment couldn’t be started. You haven’t been charged, so try again." };
  }
  redirect(checkout);
}

/** Single matches one phone may ask about at a time. */
const REMINDERS = 100;

/** Turns a reminder on or off for this phone. Returns what went wrong, if anything. */
export async function setReminder(kind: "faculty" | "match", id: string, on: boolean, address: Address | null): Promise<string | null> {
  if (!pushKey()) return "Reminders aren’t switched on yet.";
  if ((kind !== "faculty" && kind !== "match") || typeof id !== "string") return "That can’t be followed.";
  const db = getSql();
  if (!on) {
    const device = await knownDevice();
    if (device) await (kind === "faculty" ? db`delete from follows where device = ${device} and team_id = ${id}` : db`delete from reminders where device = ${device} and match_id = ${id}`);
    refresh();
    return null;
  }
  if (!address || !validAddress(address)) return "This browser can’t show reminders. Open UBfut in Chrome and try again.";
  if (!(await canFollow(kind, id))) return kind === "faculty" ? "That faculty is no longer listed." : "That match has already started.";
  const device = await rememberDevice();
  const { endpoint, p256dh, auth } = address;
  const problem = await db.begin(async (tx) => {
    // The same browser under a new cookie: the old one can't be used any more.
    await tx`delete from push_devices where endpoint = ${endpoint} and device <> ${device}`;
    await tx`insert into push_devices ${tx({ device, endpoint, p256dh, auth })} on conflict (device) do update set endpoint = excluded.endpoint, p256dh = excluded.p256dh, auth = excluded.auth`;
    if (kind === "faculty") await tx`insert into follows ${tx({ device, teamId: id })} on conflict do nothing`;
    else {
      const [{ count }] = await tx`select count(*)::int as count from reminders r join matches m on m.id = r.match_id where r.device = ${device} and m.status in ('scheduled', 'postponed')`;
      if (count >= REMINDERS) return `You can have ${REMINDERS} match reminders at once. Follow the faculty instead.`;
      await tx`insert into reminders ${tx({ device, matchId: id })} on conflict do nothing`;
    }
    return null;
  });
  refresh();
  return problem;
}
