import type { Metadata } from "next";
import Link from "next/link";
import { DayPicker } from "@/components/day-bar";
import { LiveRefresh } from "@/components/live-refresh";
import { MatchCard } from "@/components/match";
import { getLeague } from "@/lib/data";
import { dayKey, dayLabel, FRIENDLIES, isDay, matchDays, type Show } from "@/lib/days";
import { isLive } from "@/lib/football";

export const metadata: Metadata = { title: "Matches" };

const TABS: [Show, string][] = [["upcoming", "Upcoming"], ["live", "Live"], ["completed", "Completed"]];
const NONE: Record<Show, string> = { upcoming: "No matches to be played", live: "Nothing is live", completed: "No results" };

export default async function Matches({ searchParams }: PageProps<"/matches">) {
  const [league, query] = await Promise.all([getLeague(), searchParams]);
  const today = dayKey(new Date());
  const show = TABS.find(([id]) => id === query.show)?.[0] ?? "upcoming";
  const day = isDay(query.day) ? query.day : undefined;
  const tournament = [...league.tournaments, { id: FRIENDLIES, name: "Friendlies" }].find((t) => t.id === query.tournament);
  const days = matchDays(league, today, show, { day, tournamentId: tournament?.id });
  const live = league.matches.filter(isLive).length;

  const href = (to: { show?: Show; day?: string; tournament?: string }) => {
    const q = new URLSearchParams();
    const next = { show, day, tournament: tournament?.id, ...to };
    if (next.show !== "upcoming") q.set("show", next.show);
    if (next.day) q.set("day", next.day);
    if (next.tournament) q.set("tournament", next.tournament);
    return q.size ? `/matches?${q}` : "/matches";
  };
  return (
    <div className="narrow">
      {/* Also polls before kick-off, so a match goes live on its own. */}
      <LiveRefresh />
      <h1>Matches</h1>
      <nav className="tabs" aria-label="Which matches">
        {TABS.map(([id, label]) => <Link key={id} href={href({ show: id, day: undefined })} scroll={false} aria-current={id === show ? "true" : undefined}>{label}{id === "live" && live > 0 && ` (${live})`}</Link>)}
      </nav>
      <div className="tools">
        <DayPicker value={day ?? today} label={day ? dayLabel(day, today) : "Any date"} today={today} tournament={tournament?.id} />
        {day && <Link href={href({ day: undefined })} scroll={false} className="chip">Clear date</Link>}
        <details className="filter" key={href({})}>
          <summary className="chip" data-on={tournament ? "" : undefined}>
            {tournament?.name ?? "Filter"}
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16l-6 7.5V19l-4-2v-4.5z" /></svg>
          </summary>
          <nav aria-label="Tournament">
            <Link href={href({ tournament: undefined })} scroll={false} aria-current={!tournament ? "true" : undefined}>All tournaments</Link>
            {league.tournaments.map((t) => <Link key={t.id} href={href({ tournament: t.id })} scroll={false} aria-current={t === tournament ? "true" : undefined}>{t.name}</Link>)}
            <Link href={href({ tournament: FRIENDLIES })} scroll={false} aria-current={tournament?.id === FRIENDLIES ? "true" : undefined}>Friendlies</Link>
          </nav>
        </details>
      </div>
      {days.map(([key, list]) => (
        <details key={`${show} ${key}`} open className="matchday">
          <summary>
            <h2>{dayLabel(key, today)}</h2>
            <span>{list.length} {list.length === 1 ? "match" : "matches"}</span>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
          </summary>
          <ul>{list.map((m) => <MatchCard key={m.id} match={m} league={league} />)}</ul>
        </details>
      ))}
      {!days.length && <p className="empty">{NONE[show]}{tournament && (tournament.id === FRIENDLIES ? " in friendlies" : ` in the ${tournament.name}`)}{day ? (day === today ? " today" : " on this day") : " right now"}.</p>}
    </div>
  );
}
