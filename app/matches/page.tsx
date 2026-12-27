import type { Metadata } from "next";
import Link from "next/link";
import { DayPicker, DayStrip } from "@/components/day-bar";
import { LiveRefresh } from "@/components/live-refresh";
import { MatchLine } from "@/components/match";
import { MatchGroups } from "@/components/match-groups";
import { getLeague } from "@/lib/data";
import { dayKey, dayLabel, isDay, matchesOn, openingDay, shiftDay } from "@/lib/days";
import { byKickoff, isLive } from "@/lib/football";

export const metadata: Metadata = { title: "Matches" };

export default async function Matches({ searchParams }: PageProps<"/matches">) {
  const [league, query] = await Promise.all([getLeague(), searchParams]);
  const today = dayKey(new Date());
  const live = league.matches.filter(isLive).sort(byKickoff);
  const liveOnly = query.live === "1";
  const day = isDay(query.day) ? query.day : openingDay(today, league);
  const matches = liveOnly ? live : matchesOn(day, today, league);
  const next = openingDay(today, league);

  // Tournaments in their usual order, then by name for faculties' own cups.
  const order = new Map(league.tournaments.map((t, i) => [t.id, i]));
  const groups = [...Map.groupBy(matches, (m) => m.competitionId)]
    .map(([id, list]) => ({ competition: league.competitions.find((c) => c.id === id)!, list }))
    .sort((a, b) => order.get(a.competition.tournamentId)! - order.get(b.competition.tournamentId)! || a.competition.name.localeCompare(b.competition.name));
  const days = Array.from({ length: 15 }, (_, i) => shiftDay(day, i - 7)).map((key) => ({ key, label: dayLabel(key, today) }));

  return (
    <>
      {/* Also polls before kick-off, so a match goes live on its own. */}
      <LiveRefresh />
      <div className="matches-top">
        <h1>Matches</h1>
        <div className="matches-tools">
          <Link href={liveOnly ? "/matches" : "/matches?live=1"} scroll={false} className="live-only" aria-current={liveOnly ? "true" : undefined} data-on={live.length ? "" : undefined}>Live{live.length > 0 && ` ${live.length}`}</Link>
          <DayPicker value={day} today={today} />
        </div>
      </div>
      <DayStrip days={days} chosen={liveOnly ? null : day} />
      {groups.length ? (
        <MatchGroups count={groups.length}>
          {groups.map(({ competition, list }) => (
            <details key={competition.id} open className="group">
              <summary>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 4h9v5.5a4.5 4.5 0 01-9 0zM7.5 6H4.2c0 3.4 1.2 5.5 4 6M16.5 6h3.3c0 3.4-1.2 5.5-4 6M12 14v5.5M8.5 20h7" /></svg>
                <h2>{competition.name} <span className="muted">{[...new Set(list.map((m) => m.round))].join(", ")}</span></h2>
                <svg viewBox="0 0 24 24" aria-hidden="true" className="chevron"><path d="M6 15l6-6 6 6" /></svg>
              </summary>
              <ul>{list.map((m) => <MatchLine key={m.id} match={m} league={league} />)}</ul>
            </details>
          ))}
        </MatchGroups>
      ) : (
        <p className="empty groups">
          {liveOnly ? "Nothing is live right now." : `No matches ${day === today ? "today" : "on this day"}.`}{" "}
          {matchesOn(next, today, league).length > 0 && (liveOnly || next !== day) && <Link href={`/matches?day=${next}`}>{next === today ? "See today’s matches" : `Next matches: ${dayLabel(next, today)}`}</Link>}
        </p>
      )}
    </>
  );
}
