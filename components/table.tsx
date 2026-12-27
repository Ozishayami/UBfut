import Link from "next/link";
import { form, standings } from "@/lib/football";
import { wrappable } from "@/lib/format";
import type { Competition, League } from "@/lib/types";
import { Badge, Form, teamOf } from "./match";

export function LeagueTable({ competition, league, compact }: { competition: Competition; league: League; compact?: boolean }) {
  return (
    <table className={compact ? "table compact" : "table"}>
      <caption className="sr">{competition.name} standings</caption>
      <thead>
        <tr>
          <th scope="col"><abbr title="Position">#</abbr></th>
          <th scope="col" className="grow">Team</th>
          <th scope="col"><abbr title="Played">P</abbr></th>
          {!compact && <>
            <th scope="col"><abbr title="Won">W</abbr></th>
            <th scope="col"><abbr title="Drawn">D</abbr></th>
            <th scope="col"><abbr title="Lost">L</abbr></th>
          </>}
          <th scope="col"><abbr title="Goal difference">GD</abbr></th>
          <th scope="col"><abbr title="Points">Pts</abbr></th>
          {!compact && <th scope="col" className="col-form">Form</th>}
        </tr>
      </thead>
      <tbody>
        {standings(competition, league).map((r, i) => {
          const team = teamOf(league, r.teamId);
          const gd = r.gf - r.ga;
          return (
            <tr key={r.teamId}>
              <td>{i + 1}</td>
              <th scope="row" className="grow"><Link href={`/teams/${team.id}`} className="side"><Badge team={team} /> <span>{wrappable(team.name)}</span></Link></th>
              <td>{r.played}</td>
              {!compact && <><td>{r.won}</td><td>{r.drawn}</td><td>{r.lost}</td></>}
              <td>{gd > 0 ? `+${gd}` : gd < 0 ? `−${-gd}` : 0}</td>
              <td><b>{r.points}</b></td>
              {!compact && <td className="col-form"><Form results={form(team.id, league, competition.id)} /></td>}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
