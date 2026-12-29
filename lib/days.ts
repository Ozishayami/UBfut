import { byKickoff, isLive } from "./football.ts";
import type { League, Match } from "./types";

const local = (at: string | Date) => new Date(new Date(at).getTime() + 3_600_000).toISOString();
/** Calendar day in Benin City (UTC+1 all year), as YYYY-MM-DD. */
export const dayKey = (at: string | Date) => local(at).slice(0, 10);
/** Hours since midnight in Benin City, with minutes as a fraction. */
export const hourOf = (at: string | Date) => Number(local(at).slice(11, 13)) + Number(local(at).slice(14, 16)) / 60;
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

/** Stands in for a tournament when only friendlies are wanted. */
export const FRIENDLIES = "friendlies";
export type Show = "upcoming" | "live" | "completed";
/** The Matches screen: days in reading order, each with its matches. Upcoming includes what is live. */
export function matchDays(league: League, today: string, show: Show, only: { day?: string; tournamentId?: string } = {}): [day: string, matches: Match[]][] {
  const friendlies = only.tournamentId === FRIENDLIES;
  const sessions = new Set(league.competitions.filter((c) => !only.tournamentId || c.tournamentId === only.tournamentId).map((c) => c.id));
  const matches = league.matches
    .filter((m) => (show === "live" ? isLive(m) : (m.status === "finished" || m.status === "void") === (show === "completed")))
    .filter((m) => (m.competitionId ? sessions.has(m.competitionId) : friendlies || !only.tournamentId) && (!only.day || dayOf(m, today) === only.day))
    .sort(byKickoff);
  const days = [...Map.groupBy(matches, (m) => dayOf(m, today))].sort(([a], [b]) => a.localeCompare(b));
  if (show === "completed") return days.reverse();
  // Days already gone hold only postponed or unstarted matches; what is next comes first.
  return [...days.filter(([d]) => d >= today), ...days.filter(([d]) => d < today)];
}
