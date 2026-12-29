import { dayKey, hourOf } from "./days.ts";
import type { League } from "./types";

export type Pitch = { /** First and last hour it can be used, on the 24-hour clock. */ opens: number; closes: number; /** Naira for one hour. */ price: number };
export type Booking = { id: string; day: string; hour: number; name: string; phone: string; purpose: string; price: number; status: "requested" | "confirmed" | "declined" };

/** How far ahead a pitch can be booked. */
export const DAYS_AHEAD = 14;
/** Hours a match keeps the pitch for, counted from kick-off. */
const MATCH_HOURS = 2;

const naira = new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", currencyDisplay: "narrowSymbol", maximumFractionDigits: 0 });
export const priceLabel = (price: number) => (price ? naira.format(price) : "Free");
export const hourLabel = (hour: number) => `${hour % 12 || 12}:00 ${hour % 24 < 12 ? "AM" : "PM"}`;

/** Each hour still to come on a day, and what has it. There is one pitch, so every match is on it. */
export function slots(pitch: Pitch, day: string, confirmed: number[], league: League, now: Date) {
  const kickoffs = league.matches
    .filter((m) => dayKey(m.kickoff) === day && m.status !== "postponed")
    .map((m) => hourOf(m.kickoff));
  const today = dayKey(now);
  return Array.from({ length: pitch.closes - pitch.opens }, (_, i) => pitch.opens + i)
    .filter((hour) => day > today || (day === today && hour > hourOf(now)))
    .map((hour): { hour: number; state: "free" | "booked" | "match" } => {
      if (kickoffs.some((k) => hour < k + MATCH_HOURS && hour + 1 > k)) return { hour, state: "match" };
      return { hour, state: confirmed.includes(hour) ? "booked" : "free" };
    });
}

/** A Nigerian number as 0XXXXXXXXXX, or null. */
export function phoneNumber(raw: string) {
  const digits = raw.replace(/[\s()-]/g, "").replace(/^\+?234/, "0");
  return /^0[7-9]\d{9}$/.test(digits) ? digits : null;
}
