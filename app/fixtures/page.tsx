import type { Metadata } from "next";
import Link from "next/link";
import { LiveRefresh } from "@/components/live-refresh";
import { MatchDays } from "@/components/match";
import { getLeague } from "@/lib/data";
import { byKickoff } from "@/lib/football";

export const metadata: Metadata = { title: "Fixtures and results" };

export default async function Fixtures({ searchParams }: PageProps<"/fixtures">) {
  const [league, query] = await Promise.all([getLeague(), searchParams]);
  const results = query.show === "results";
  const tournament = league.tournaments.find((t) => t.id === query.tournament);
  const sessions = new Set(league.competitions.filter((c) => c.tournamentId === tournament?.id).map((c) => c.id));
  const matches = league.matches
    .filter((m) => (m.status === "finished") === results && (!tournament || sessions.has(m.competitionId)))
    .sort(byKickoff);
  if (results) matches.reverse();
  const href = (show: boolean, id?: string) => {
    const q = new URLSearchParams();
    if (show) q.set("show", "results");
    if (id) q.set("tournament", id);
    return q.size ? `/fixtures?${q}` : "/fixtures";
  };
  return (
    <>
      <LiveRefresh />
      <h1>{results ? "Results" : "Fixtures"}</h1>
      <div className="filters">
        <nav aria-label="Fixtures or results">
          <Link href={href(false, tournament?.id)} aria-current={!results ? "true" : undefined}>Fixtures</Link>
          <Link href={href(true, tournament?.id)} aria-current={results ? "true" : undefined}>Results</Link>
        </nav>
        <nav aria-label="Tournament">
          <Link href={href(results)} aria-current={!tournament ? "true" : undefined}>All</Link>
          {league.tournaments.map((t) => <Link key={t.id} href={href(results, t.id)} aria-current={t === tournament ? "true" : undefined}>{t.name}</Link>)}
        </nav>
      </div>
      {matches.length ? <MatchDays matches={matches} league={league} /> : <p className="empty">{results ? "No results yet." : "No fixtures left to play."}</p>}
    </>
  );
}
