import Link from "next/link";
import { byKickoff, champion, currentSession, isLive, sessionsOf, topScorers } from "@/lib/football";
import { formatDay } from "@/lib/format";
import type { Competition, League, Tournament } from "@/lib/types";
import { Champions } from "./champions";
import { LiveRefresh } from "./live-refresh";
import { Badge, MatchRow, teamOf } from "./match";
import { Scorers } from "./players";
import { LeagueTable } from "./table";

/** The one thing worth knowing about a cup right now, or null when nothing has been played or planned. */
export function CupStatus({ tournament, league, facultyId, fallback }: { tournament: Tournament; league: League; facultyId?: string; fallback: string }) {
  const sessions = sessionsOf(tournament.id, league, facultyId);
  const ids = new Set(sessions.map((c) => c.id));
  const matches = league.matches.filter((m) => m.competitionId && ids.has(m.competitionId)).sort(byKickoff);
  const live = matches.filter(isLive).length;
  if (live) return <span className="live">{live} live now</span>;
  const next = matches.find((m) => m.status === "scheduled");
  if (next) return <>Next match {formatDay(next.kickoff)}</>;
  // Across faculties there is no single winner to name.
  if (tournament.perFaculty && !facultyId) return <>{fallback}</>;
  for (const c of sessions) {
    const winner = champion(c, league);
    if (winner) return <>{c.season} winners: {teamOf(league, winner).name}</>;
  }
  return <>{sessions.length ? "No matches scheduled" : fallback}</>;
}

export function Details({ tournament }: { tournament: Tournament }) {
  return (
    <>
      {(tournament.played || tournament.openTo || tournament.squadSize) && (
        <dl className="facts">
          {tournament.played && <div><dt>Played</dt><dd>{tournament.played}</dd></div>}
          {tournament.openTo && <div><dt>Who can play</dt><dd>{tournament.openTo}</dd></div>}
          {tournament.squadSize && <div><dt>Squad</dt><dd>{tournament.squadSize} players each</dd></div>}
        </dl>
      )}
      {tournament.about && <div className="article about">{tournament.about.split(/\n\s*\n/).map((p, i) => <p key={i}>{p}</p>)}</div>}
    </>
  );
}

/** A tournament's sessions: a switcher, then the chosen one with its winners, table, matches and scorers. */
export function Sessions({ tournament, league, facultyId, chosen, path, children }: { tournament: Tournament; league: League; facultyId?: string; chosen: unknown; path: string; children?: React.ReactNode }) {
  const sessions = sessionsOf(tournament.id, league, facultyId);
  const current = currentSession(tournament.id, league, facultyId);
  const session = sessions.find((c) => c.id === chosen) ?? current;
  const sameName = new Set(sessions.map((c) => c.name)).size === 1;
  // The session on show already names its winners at the top.
  const winners = sessions.filter((c) => c !== session).flatMap((c) => {
    const team = champion(c, league);
    return team ? [{ session: c, team: teamOf(league, team) }] : [];
  });
  return (
    <>
      {sessions.length > 1 && (
        <nav className="filters sessions" aria-label="Session">
          {sessions.map((c) => <Link key={c.id} href={`${path}?session=${c.id}`} scroll={false} aria-current={c === session ? "true" : undefined}>{sameName ? c.season : `${c.name} ${c.season}`}</Link>)}
        </nav>
      )}
      {session && <Champions competition={session} league={league} current={session === current} />}
      {children}
      {session ? <Session competition={session} league={league} /> : <p className="empty">{facultyId ? `${teamOf(league, facultyId).name} hasn’t started its ${tournament.name} yet.` : `${tournament.name} hasn’t started yet.`} Fixtures and results will show here once it does.</p>}
      {winners.length > 0 && <section><h2>Past winners</h2><ul className="list">{winners.map(({ session: c, team }) => <li key={c.id} className="event"><Badge team={team} /><span><b>{team.name}</b><small>{c.name} {c.season}</small></span></li>)}</ul></section>}
    </>
  );
}

function Session({ competition, league }: { competition: Competition; league: League }) {
  const matches = league.matches.filter((m) => m.competitionId === competition.id).sort(byKickoff);
  const rounds = [...Map.groupBy(matches, (m) => m.round)];
  // Cups read latest round first; the final matters more than the opener.
  if (competition.format === "knockout") rounds.reverse();
  const decided = champion(competition, league) !== null;
  return (
    <>
      {matches.some(isLive) && <LiveRefresh />}
      {competition.format === "league" && <section><h2>Table <span className="muted">{competition.season}</span></h2><LeagueTable competition={competition} league={league} /></section>}
      <div className="split">
        <div>
          {decided && <h2 className="all">Every match</h2>}
          {rounds.map(([round, list]) => (
            <section key={round}>{decided ? <h3>{round}</h3> : <h2>{round}</h2>}<ul className="list">{list.map((m) => <MatchRow key={m.id} match={m} league={league} showDay />)}</ul></section>
          ))}
          {!rounds.length && <section><h2>Matches</h2><p className="empty">No matches drawn yet.</p></section>}
        </div>
        <div>
          <section><h2>Top scorers</h2><Scorers rows={topScorers(league, competition.id).slice(0, 10)} league={league} /></section>
          {competition.format === "knockout" && !competition.facultyId && (
            <section><h2>Teams</h2><ul className="list">{competition.teamIds.map((t) => teamOf(league, t)).map((t) => <li key={t.id}><Link href={`/teams/${t.id}`} className="event"><Badge team={t} /><b>{t.name}</b></Link></li>)}</ul></section>
          )}
        </div>
      </div>
    </>
  );
}
