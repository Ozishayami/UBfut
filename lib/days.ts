import { byKickoff, isLive } from "./football.ts";
import type { League, Match } from "./types";

/** Calendar day in Benin City (UTC+1 all year), as YYYY-MM-DD. */
export const dayKey = (at: string | Date) => new Date(new Date(at).getTime() + 3_600_000).toISOString().slice(0, 10);
export function shiftDay(day: string, by: number) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + by);
  return d.toISOString().slice(0, 10);
}
export const isDay = (value: unknown): value is string =>
  typeof value === "string" && /^20\d\d-\d\d-\d\d$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().startsWith(value);

const short = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });
export function dayLabel(day: string, today: string) {
  if (day === today) return "Today";
  if (day === shiftDay(today, -1)) return "Yesterday";
  if (day === shiftDay(today, 1)) return "Tomorrow";
  return short.format(new Date(day));
}

/** A live match counts as today's even when it was down for another day. */
const dayOf = (m: Match, today: string) => (isLive(m) ? today : dayKey(m.kickoff));
export const matchesOn = (day: string, today: string, league: League) => league.matches.filter((m) => dayOf(m, today) === day).sort(byKickoff);

/** Today if there is football today, else the next day with some, else today. */
export function openingDay(today: string, league: League) {
  if (matchesOn(today, today, league).length) return today;
  const next = league.matches.filter((m) => m.status === "scheduled" && dayKey(m.kickoff) > today).sort(byKickoff)[0];
  return next ? dayKey(next.kickoff) : today;
}
