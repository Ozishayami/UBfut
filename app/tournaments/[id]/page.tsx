import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LiveRefresh } from "@/components/live-refresh";
import { Badge, MatchRow, teamOf } from "@/components/match";
import { Scorers } from "@/components/players";
import { LeagueTable } from "@/components/table";
import { getLeague } from "@/lib/data";
import { byKickoff, champion, isLive, sessionsOf, topScorers } from "@/lib/football";
import { formatDay } from "@/lib/format";
import type { Competition, League } from "@/lib/types";

export async function generateMetadata({ params }: PageProps<"/tournaments/[id]">): Promise<Metadata> {
  const [league, { id }] = await Promise.all([getLeague(), params]);
  return { title: league.tournaments.find((t) => t.id === id)?.name ?? "Tournament not found" };
}

export default async function TournamentPage({ params, searchParams }: PageProps<"/tournaments/[id]">) {
  const [league, { id }, query] = await Promise.all([getLeague(), params, searchParams]);
  const tournament = league.tournaments.find((t) => t.id === id);
  if (!tournament) notFound();
  const sessions = sessionsOf(id, league);
  const session = sessions.find((c) => c.id === query.session) ?? sessions[0];
  const news = league.news.filter((n) => n.tournamentId === id).slice(0, 5);
  const winners = sessions.flatMap((c) => {
    const team = champion(c, league);
    return team ? [{ session: c, team: teamOf(league, team) }] : [];
  });
  return (
    <>
      <h1>{tournament.name}</h1>
      {(tournament.played || tournament.openTo) && (
        <dl className="facts">
          {tournament.played && <div><dt>Played</dt><dd>{tournament.played}</dd></div>}
          {tournament.openTo && <div><dt>Who can play</dt><dd>{tournament.openTo}</dd></div>}
        </dl>
      )}
      {tournament.about && <div className="article about">{tournament.about.split(/\n\s*\n/).map((p, i) => <p key={i}>{p}</p>)}</div>}
      {sessions.length > 1 && (
        <nav className="filters sessions" aria-label="Session">
          {sessions.map((c) => <Link key={c.id} href={`/tournaments/${id}?session=${c.id}`} scroll={false} aria-current={c === session ? "true" : undefined}>{c.name === tournament.name ? c.season : `${c.name} ${c.season}`}</Link>)}
        </nav>
      )}
      {session ? <Session competition={session} league={league} /> : <p className="empty">{tournament.name} hasn’t started yet. Teams, fixtures and results will show here once it does.</p>}
      {(news.length > 0 || winners.length > 0) && (
        <div className="split even">
          {news.length > 0 && <section><h2>News</h2><ul className="list more">{news.map((n) => <li key={n.id}><Link href={`/news/${n.id}`}><b>{n.title}</b><small>{formatDay(n.publishedAt)}</small></Link></li>)}</ul></section>}
          {winners.length > 0 && <section><h2>Past winners</h2><ul className="list">{winners.map(({ session: c, team }) => <li key={c.id} className="event"><Badge team={team} /><span><b>{team.name}</b><small>{c.name} {c.season}</small></span></li>)}</ul></section>}
        </div>
      )}
    </>
  );
}

function Session({ competition, league }: { competition: Competition; league: League }) {
  const matches = league.matches.filter((m) => m.competitionId === competition.id).sort(byKickoff);
  const rounds = [...Map.groupBy(matches, (m) => m.round)];
  // Cups read latest round first; the final matters more than the opener.
  if (competition.format === "knockout") rounds.reverse();
  return (
    <>
      {matches.some(isLive) && <LiveRefresh />}
      {competition.format === "league" && <section><h2>Table <span className="muted">{competition.season}</span></h2><LeagueTable competition={competition} league={league} /></section>}
      <div className="split">
        <div>
          {rounds.map(([round, list]) => (
            <section key={round}><h2>{round}</h2><ul className="list">{list.map((m) => <MatchRow key={m.id} match={m} league={league} showDay />)}</ul></section>
          ))}
          {!rounds.length && <section><h2>Matches</h2><p className="empty">No matches drawn yet.</p></section>}
        </div>
        <div>
          <section><h2>Top scorers</h2><Scorers rows={topScorers(league, competition.id).slice(0, 10)} league={league} /></section>
          {competition.format === "knockout" && (
            <section><h2>Teams</h2><ul className="list">{competition.teamIds.map((t) => teamOf(league, t)).map((t) => <li key={t.id}><Link href={`/teams/${t.id}`} className="event"><Badge team={t} /><b>{t.name}</b></Link></li>)}</ul></section>
          )}
        </div>
      </div>
    </>
  );
}
