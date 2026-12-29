import { dayKey, hourOf, shiftDay } from "./days.ts";
import { isLive } from "./football.ts";
import type { Match } from "./types";

export type Timing = { /** Minutes in one half. */ halfMinutes: number; /** Minutes between the halves. */ breakMinutes: number };
/** A friendly fills a one-hour booking: 25, a 7-minute break, 25, then time to clear the pitch. */
export const FRIENDLY: Timing = { halfMinutes: 25, breakMinutes: 7 };
/** What a new tournament session starts with; staff can change it. */
export const TOURNAMENT: Timing = { halfMinutes: 45, breakMinutes: 15 };
export type Hours = { /** First and last hour the pitch can be used, on the 24-hour clock. */ opens: number; closes: number };
/** Used to suggest times until staff set the pitch's hours. */
export const DEFAULT_HOURS: Hours = { opens: 7, closes: 19 };

const MIN = 60_000;
/** Minutes left clear after each match for the next teams to get on. */
const CHANGEOVER = 3;
/** How long a match has the pitch, in minutes. */
export const pitchMinutes = (t: Timing) => 2 * t.halfMinutes + t.breakMinutes + CHANGEOVER;

/** The match already on the pitch at some point in this stretch. There is one pitch, so every match is on it. */
export function clashWith(matches: Match[], start: number, minutes: number, exceptId?: string, now = Date.now()) {
  return matches.find((m) => {
    if (m.id === exceptId || m.status === "void" || m.status === "postponed") return false;
    const from = Date.parse(m.kickoff);
    const planned = from + pitchMinutes(m) * MIN;
    // A match running late keeps the pitch until it ends.
    return start < (isLive(m) ? Math.max(planned, now) : planned) && start + minutes * MIN > from;
  });
}

/** Kick-off times on the hour that are still free, soonest first. */
export function freeTimes(matches: Match[], hours: Hours, timing: Timing, from: Date, days: number, exceptId?: string, now = new Date()): string[] {
  const start = from > now ? from : now;
  const minutes = pitchMinutes(timing);
  const times: string[] = [];
  for (let d = 0; d < days; d++) {
    const day = shiftDay(dayKey(start), d);
    for (let hour = hours.opens; hour * 60 + minutes <= hours.closes * 60; hour++) {
      const at = kickoffAt(day, hour);
      if (at >= start.getTime() && !clashWith(matches, at, minutes, exceptId, now.getTime())) times.push(new Date(at).toISOString());
    }
  }
  return times;
}

/** An hour of a day in Benin City (UTC+1 all year), as a timestamp. */
export const kickoffAt = (day: string, hour: number) => Date.parse(`${day}T00:00:00+01:00`) + hour * 60 * MIN;

/** Each hour still to come on a day, and what has it. */
export function slots(hours: Hours, day: string, matches: Match[], now: Date) {
  const today = dayKey(now);
  return Array.from({ length: hours.closes - hours.opens }, (_, i) => hours.opens + i)
    .filter((hour) => day > today || (day === today && hour > hourOf(now)))
    .map((hour): { hour: number; state: "free" | "booked" | "match" } => {
      const taken = clashWith(matches, kickoffAt(day, hour), pitchMinutes(FRIENDLY), undefined, now.getTime());
      return { hour, state: !taken ? "free" : taken.competitionId ? "match" : "booked" };
    });
}
