"use server";
import { refresh } from "next/cache";
import type { Result } from "@/app/admin/actions";
import { confirmedHours, getPitch } from "@/lib/bookings";
import { getLeague, usingSampleData } from "@/lib/data";
import { dayKey, dayLabel, isDay, shiftDay } from "@/lib/days";
import { getSql } from "@/lib/db";
import { DAYS_AHEAD, hourLabel, phoneNumber, slots } from "@/lib/slots";

/** Open requests one phone number may have at a time. */
const PER_PHONE = 3;
/** Stops a flood of junk from filling the table; staff clear requests as they answer them. */
const OPEN_REQUESTS = 300;

/** Anyone can send this, so every value is checked here and nothing is confirmed until staff do it. */
export async function requestBooking(_: Result, form: FormData): Promise<Result> {
  const field = (key: string) => String(form.get(key) ?? "").trim();
  // People never see this field; bots fill it in.
  if (field("website")) return { done: "Request sent." };
  const [day, name, purpose, phone] = [field("day"), field("name"), field("purpose"), phoneNumber(field("phone"))];
  const hour = field("hour") === "" ? NaN : Number(field("hour"));
  const today = dayKey(new Date());
  if (!isDay(day) || day < today || day >= shiftDay(today, DAYS_AHEAD)) return { error: `Choose a day in the next ${DAYS_AHEAD} days.` };
  if (Number.isNaN(hour)) return { error: "Choose a time." };
  if (!name || name.length > 80) return { error: "Enter your name, up to 80 characters." };
  if (!phone) return { error: "Enter a Nigerian phone number, such as 0803 123 4567." };
  if (!purpose || purpose.length > 120) return { error: "Say who is playing, in up to 120 characters." };
  if (usingSampleData()) return { error: "This is the sample version, so nothing was booked or charged." };
  try {
    const pitch = await getPitch();
    if (!pitch) return { error: "The pitch isn’t open for booking right now." };
    const slot = slots(pitch, day, await confirmedHours(day), await getLeague(), new Date()).find((s) => s.hour === hour);
    if (slot?.state !== "free") return { error: "That time has just gone. Choose another." };
    const sql = getSql();
    await sql`delete from bookings where day < current_date - 30`;
    const [open] = await sql<{ total: number; mine: number; same: number }[]>`
      select count(*)::int as total, count(*) filter (where phone = ${phone})::int as mine,
        count(*) filter (where phone = ${phone} and day = ${day} and hour = ${hour})::int as same
      from bookings where status = 'requested' and day >= ${today}`;
    if (open.same) return { error: "You’ve already asked for this time. Staff will get back to you." };
    if (open.mine >= PER_PHONE) return { error: `You already have ${PER_PHONE} requests waiting. Staff need to answer those first.` };
    if (open.total >= OPEN_REQUESTS) return { error: "Too many requests are waiting right now. Try again tomorrow." };
    await sql`insert into bookings ${sql({ day, hour, name, phone, purpose, price: pitch.price })}`;
    refresh();
    return { done: `Request sent for ${dayLabel(day, today)} at ${hourLabel(hour)}. It isn’t booked until staff call ${phone} to confirm it and arrange payment.` };
  } catch (e) {
    console.error(e);
    return { error: "That wasn’t sent. Check your connection and try again." };
  }
}
