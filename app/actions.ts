"use server";
import { refresh } from "next/cache";
import type { Result } from "@/app/admin/actions";
import { getPitch } from "@/lib/bookings";
import { getLeague, usingSampleData } from "@/lib/data";
import { dayKey, dayLabel, isDay, shiftDay } from "@/lib/days";
import { getSql } from "@/lib/db";
import { rememberDevice } from "@/lib/device";
import { teamOf } from "@/lib/football";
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
