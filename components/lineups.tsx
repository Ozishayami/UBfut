import Link from "next/link";
import { place } from "@/lib/lineups";
import { numberIn, squadFor } from "@/lib/squads";
import type { League, Match } from "@/lib/types";
import { Badge, teamOf } from "./match";
import { PlayerList } from "./players";

const ICON = {
  goal: "M12 3a9 9 0 100 18 9 9 0 000-18zM12 8.2l3.6 2.6-1.4 4.2H9.8l-1.4-4.2zM12 3v5.2M20.5 9.5l-4.9 1.3M17.4 19.2l-3.2-4.2M6.6 19.2L9.8 15M3.5 9.5l4.9 1.3",
  off: "M12 5v14M6 13l6 6 6-6",
  on: "M12 19V5M6 11l6-6 6 6",
};
function Icon({ name, label }: { name: keyof typeof ICON; label: string }) {
  return <span className={`mark mark-${name}`} role="img" aria-label={label}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICON[name]} /></svg></span>;
}

/** Everything a player did in this match, as small icons. */
function Marks({ playerId, match, league }: { playerId: string; match: Match; league: League }) {
  const events = league.events.filter((e) => e.matchId === match.id && e.playerId === playerId);
  const subs = league.substitutions.filter((s) => s.matchId === match.id);
  const on = subs.find((s) => s.onId === playerId);
  const off = subs.find((s) => s.offId === playerId);
  return (
    <span className="marks">
      {events.map((e) => {
        if (e.kind === "yellow" || e.kind === "red") return <span key={e.id} className={`mark mark-card ${e.kind}`} role="img" aria-label={`${e.kind === "red" ? "Red" : "Yellow"} card, ${e.minute} minutes`} />;
        return <Icon key={e.id} name="goal" label={`${e.kind === "own_goal" ? "Own goal" : "Goal"}, ${e.minute} minutes`} />;
      })}
      {on && <Icon name="on" label={`Came on, ${on.minute} minutes`} />}
      {off && <Icon name="off" label={`Went off, ${off.minute} minutes`} />}
    </span>
  );
}

export function Lineups({ match, league }: { match: Match; league: League }) {
  const sides = ([["home", match.homeTeamId], ["away", match.awayTeamId]] as const).map(([side, teamId]) => ({
    side,
    team: teamOf(league, teamId),
    lineup: league.lineups.find((l) => l.matchId === match.id && l.teamId === teamId),
  }));
  const player = (id: string) => league.players.find((p) => p.id === id);

  if (!match.competitionId) return <p className="empty">Friendlies don’t have lineups.</p>;
  if (!sides.some((s) => s.lineup)) {
    return (
      <>
        <p className="empty">Lineups aren’t out yet. These are the registered squads.</p>
        <div className="split even">
          {sides.map(({ team }) => (
            <section key={team.id}>
              <div className="head"><h2>{team.name}</h2><Link href={`/teams/${team.id}`}>Team page</Link></div>
              <PlayerList players={squadFor(league, match.competitionId, team.id)} league={league} />
            </section>
          ))}
        </div>
      </>
    );
  }
  return (
    <div className="lineups">
      <div>
        <div className="formation">
          {sides.map(({ side, team, lineup }) => <p key={side}><b>{team.name}</b><small>{lineup?.formation ?? "Lineup not out yet"}</small></p>)}
        </div>
        <div className="pitch">
          <div className="pitch-lines" aria-hidden="true"><i /><i /><i /><i /><i /><i /></div>
          {sides.map(({ side, team, lineup }) => lineup && (
            <ul key={side} aria-label={`${team.name} starting lineup`}>
              {place(lineup, side).map(({ playerId, x, y }) => {
                const p = player(playerId);
                return p && (
                  <li key={playerId} style={{ left: `${x}%`, top: `${y}%` }}>
                    <Link href={`/players/${p.id}`}>
                      <span className="spot" style={{ background: team.color }}>{numberIn(league, match, p.id)}</span>
                      <span className="spot-name"><span className="sr">{p.name}</span><span aria-hidden="true">{p.name.split(" ").at(-1)}</span></span>
                    </Link>
                    <Marks playerId={playerId} match={match} league={league} />
                  </li>
                );
              })}
            </ul>
          ))}
        </div>
      </div>
      <div className="benches">
        {sides.map(({ team, lineup }) => lineup && (
          <section key={team.id}>
            <div className="head"><h2 className="side"><Badge team={team} /> <span>{team.name} bench</span></h2></div>
            {lineup.bench.length ? (
              <ul className="list">
                {lineup.bench.map(player).filter((p) => !!p).sort((a, b) => (numberIn(league, match, a.id) ?? 100) - (numberIn(league, match, b.id) ?? 100)).map((p) => (
                  <li key={p.id} className="event">
                    <span className="shirt">{numberIn(league, match, p.id)}</span>
                    <Link href={`/players/${p.id}`}><b>{p.name}</b></Link>
                    <Marks playerId={p.id} match={match} league={league} />
                  </li>
                ))}
              </ul>
            ) : <p className="empty">No substitutes named.</p>}
          </section>
        ))}
      </div>
    </div>
  );
}

/** Counted from what officials record, so it only claims what was logged. */
export function MatchStats({ match, league }: { match: Match; league: League }) {
  const sides = [match.homeTeamId, match.awayTeamId];
  const events = (team: string, ...kinds: string[]) => league.events.filter((e) => e.matchId === match.id && e.teamId === team && kinds.includes(e.kind)).length;
  const rows: [string, (team: string) => number][] = [
    ["Goals scored", (t) => events(t, "goal", "penalty")],
    ["From penalties", (t) => events(t, "penalty")],
    ["Own goals", (t) => events(t, "own_goal")],
    ["Yellow cards", (t) => events(t, "yellow")],
    ["Red cards", (t) => events(t, "red")],
    ["Substitutions", (t) => league.substitutions.filter((s) => s.matchId === match.id && s.teamId === t).length],
  ];
  return (
    <table className="table stats">
      <caption className="sr">Match statistics</caption>
      <thead><tr><td />{sides.map((t) => <th scope="col" key={t}>{teamOf(league, t).name}</th>)}</tr></thead>
      <tbody>{rows.map(([label, count]) => <tr key={label}><th scope="row">{label}</th>{sides.map((t) => <td key={t}><b>{count(t)}</b></td>)}</tr>)}</tbody>
    </table>
  );
}
