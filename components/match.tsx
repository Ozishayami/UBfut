import Link from "next/link";
import { clock, creditedTeam, isGoal, isLive, score, type Outcome } from "@/lib/football";
import { formatDay, formatTime, wrappable } from "@/lib/format";
import type { League, Match, MatchEvent, Team } from "@/lib/types";

export const teamOf = (league: League, id: string) => league.teams.find((t) => t.id === id)!;
/** Names a department's faculty too, for places where the team stands alone. */
export const fullName = (team: Team, league: League) => (team.facultyId ? `${team.name}, ${teamOf(league, team.facultyId).name}` : team.name);
export const competitionOf = (league: League, m: Match) => league.competitions.find((c) => c.id === m.competitionId)!;

export function Badge({ team, large }: { team: Team; large?: boolean }) {
  return <span className={large ? "badge badge-l" : "badge"} style={{ background: team.color }} aria-hidden="true">{team.code}</span>;
}

const WORDS = { W: "won", D: "drew", L: "lost" };
/** Recent results as beads on a string, newest on the right. */
export function Form({ results }: { results: Outcome[] }) {
  if (!results.length) return <span className="muted">No results yet</span>;
  return (
    <span className="form" role="img" aria-label={`Recent results, oldest first: ${results.map((r) => WORDS[r]).join(", ")}`}>
      {results.map((r, i) => <i key={i} data-r={r}>{r}</i>)}
    </span>
  );
}

export function MatchState({ match, league }: { match: Match; league: League }) {
  if (isLive(match)) {
    const c = clock(match, competitionOf(league, match).halfMinutes, new Date());
    return <span className="live">{c?.label === "HT" ? "Half-time" : c?.label}</span>;
  }
  if (match.status === "finished") return <>Full time</>;
  if (match.status === "postponed") return <>Postponed</>;
  return <>{formatTime(match.kickoff)}</>;
}

export function pensText(match: Match, league: League) {
  if (match.homePens === null || match.awayPens === null) return null;
  const homeWon = match.homePens > match.awayPens;
  const winner = teamOf(league, homeWon ? match.homeTeamId : match.awayTeamId);
  return `${winner.name} won ${Math.max(match.homePens, match.awayPens)}–${Math.min(match.homePens, match.awayPens)} on penalties`;
}

/** A side's scorers and cards so far, shown under its name while the match is live. */
function LiveStats({ match, league, teamId }: { match: Match; league: League; teamId: string }) {
  const events = league.events.filter((e) => e.matchId === match.id).sort((a, b) => a.minute - b.minute);
  const goals = events.filter((e) => isGoal(e) && creditedTeam(match, e) === teamId);
  const cards = (["yellow", "red"] as const)
    .map((kind) => ({ kind, count: events.filter((e) => e.kind === kind && e.teamId === teamId).length }))
    .filter((c) => c.count > 0);
  if (!goals.length && !cards.length) return null;
  return (
    <span className="live-stats">
      {goals.map((e) => <span key={e.id} className="live-goal">{eventText(e, league)} {e.minute}&#39;</span>)}
      {cards.map((c) => (
        <span key={c.kind} className="live-cards">
          <span className={`mark-card ${c.kind}`} aria-hidden="true" />{c.count}<span className="sr"> {c.kind} {c.count === 1 ? "card" : "cards"}</span>
        </span>
      ))}
    </span>
  );
}

export function MatchRow({ match, league, showDay }: { match: Match; league: League; showDay?: boolean }) {
  const s = score(match, league.events);
  const played = match.status === "finished" || isLive(match);
  const pens = pensText(match, league);
  return (
    <li>
      <Link href={`/matches/${match.id}`} className="match">
        <span className="match-when">
          <MatchState match={match} league={league} />
          {showDay && <small>{formatDay(match.kickoff)}</small>}
        </span>
        <span className="match-sides">
          {([[match.homeTeamId, s.home], [match.awayTeamId, s.away]] as const).map(([id, goals]) => {
            const team = teamOf(league, id);
            return (
              <span key={id}>
                <span className="side"><Badge team={team} /> <span>{team.name}</span> {played && <b>{goals}</b>}</span>
                {isLive(match) && <LiveStats match={match} league={league} teamId={id} />}
              </span>
            );
          })}
        </span>
        <span className="match-meta">{competitionOf(league, match).name}, {match.round}<br />{pens ?? match.venue}</span>
      </Link>
    </li>
  );
}

/** One match across a line: home side, time or score, away side. */
export function MatchLine({ match, league }: { match: Match; league: League }) {
  const s = score(match, league.events);
  const live = isLive(match);
  const played = match.status === "finished" || live;
  const home = teamOf(league, match.homeTeamId);
  const away = teamOf(league, match.awayTeamId);
  const pens = pensText(match, league);
  return (
    <li>
      <Link href={`/matches/${match.id}`} className="line">
        <span className="line-team home">{wrappable(home.name)}</span>
        <Badge team={home} />
        <span className="line-mid">
          {played && <b>{s.home}<span className="sr"> to </span><i aria-hidden="true">–</i>{s.away}</b>}
          {match.status === "finished" ? <small>Full time</small> : <MatchState match={match} league={league} />}
        </span>
        <Badge team={away} />
        <span className="line-team">{wrappable(away.name)}</span>
        {live && <span className="line-stats home"><LiveStats match={match} league={league} teamId={home.id} /></span>}
        {live && <span className="line-stats away"><LiveStats match={match} league={league} teamId={away.id} /></span>}
        {pens && <small className="line-pens">{pens}</small>}
      </Link>
    </li>
  );
}

/** Matches grouped under day headings, in the order given. */
export function MatchDays({ matches, league }: { matches: Match[]; league: League }) {
  const days = Map.groupBy(matches, (m) => formatDay(m.kickoff));
  return [...days].map(([day, list]) => (
    <section key={day} className="day">
      <h3>{day}</h3>
      <ul className="list">{list.map((m) => <MatchRow key={m.id} match={m} league={league} />)}</ul>
    </section>
  ));
}

/** The match as a strand of beads: home events above the string, away below. */
export function Strand({ match, league }: { match: Match; league: League }) {
  const half = competitionOf(league, match).halfMinutes;
  const minute = match.status === "finished" ? half * 2 : (clock(match, half, new Date())?.minute ?? 0);
  const pct = (m: number) => `${Math.min(100, (m / (half * 2)) * 100)}%`;
  return (
    <div className="strand" aria-hidden="true">
      <div className="strand-line">
        <div className="strand-run" style={{ width: pct(minute) }} />
        <span className="strand-ht" />
        {league.events.filter((e) => e.matchId === match.id).map((e) => {
          const side = creditedTeam(match, e) === match.homeTeamId ? "home" : "away";
          const team = teamOf(league, side === "home" ? match.homeTeamId : match.awayTeamId);
          return isGoal(e)
            ? <span key={e.id} className={`bead ${side}`} style={{ left: pct(e.minute), background: team.color }}>{e.minute}</span>
            : <span key={e.id} className={`card ${e.kind} ${e.teamId === match.homeTeamId ? "home" : "away"}`} style={{ left: pct(e.minute) }} />;
        })}
      </div>
      <div className="strand-scale"><span>Kick-off</span><span>Half-time</span><span>{half * 2}&#39;</span></div>
    </div>
  );
}

export const nameOf = (playerId: string | null, league: League) => league.players.find((p) => p.id === playerId)?.name ?? "Unnamed player";

const KIND = { goal: "", penalty: " (pen)", own_goal: " (own goal)", yellow: "", red: "" };
export function eventText(e: MatchEvent, league: League) {
  return `${nameOf(e.playerId, league)}${KIND[e.kind]}`;
}

export function Scoreboard({ match, league }: { match: Match; league: League }) {
  const home = teamOf(league, match.homeTeamId);
  const away = teamOf(league, match.awayTeamId);
  const s = score(match, league.events);
  const played = match.status === "finished" || isLive(match);
  const pens = pensText(match, league);
  const goals = (side: Team) => league.events
    .filter((e) => e.matchId === match.id && isGoal(e) && creditedTeam(match, e) === side.id)
    .sort((a, b) => a.minute - b.minute);
  const heading = played ? `${home.name} ${s.home}, ${away.name} ${s.away}` : `${home.name} against ${away.name}`;
  return (
    <section className="board">
      <h1 className="sr">{heading}</h1>
      <p className="board-top">
        <span>{competitionOf(league, match).name}, {match.round}</span>
        <span className="board-state">{match.status === "scheduled" ? "Kick-off " : ""}<MatchState match={match} league={league} /></span>
      </p>
      <div className="board-main" aria-hidden="true">
        <span className="board-team"><Badge team={home} large />{home.name}</span>
        <span className="board-score">{played ? <>{s.home}<i />{s.away}</> : <small>v</small>}</span>
        <span className="board-team"><Badge team={away} large />{away.name}</span>
      </div>
      {pens && <p className="board-pens">{pens}</p>}
      {played && <Strand match={match} league={league} />}
      {played && (
        <div className="board-goals">
          {[home, away].map((t) => (
            <ul key={t.id} aria-label={`${t.name} goals`}>
              {goals(t).map((e) => <li key={e.id}>{eventText(e, league)} {e.minute}&#39;</li>)}
            </ul>
          ))}
        </div>
      )}
      <p className="board-foot">
        <span>{formatDay(match.kickoff)}, {match.venue}</span>
      </p>
    </section>
  );
}
