import Link from "next/link";
import { POSITIONS } from "@/lib/format";
import type { League, Player } from "@/lib/types";
import { fullName, teamOf } from "./match";

export function PlayerList({ players, league, showTeam }: { players: (Player & { number?: number | null })[]; league: League; showTeam?: boolean }) {
  return (
    <ul className="list players">
      {players.map((p) => (
        <li key={p.id}>
          <Link href={`/players/${p.id}`} className="player">
            {p.number && <span className="shirt">{p.number}</span>}
            <span><b>{p.name}</b><small>{showTeam ? `${fullName(teamOf(league, p.teamId), league)}. ` : ""}{POSITIONS[p.position]}, {p.level} level</small></span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function Scorers({ rows, league }: { rows: { player: Player; goals: number }[]; league: League }) {
  if (!rows.length) return <p className="empty">No goals yet.</p>;
  return (
    <ol className="list">
      {rows.map(({ player, goals }) => (
        <li key={player.id}>
          <Link href={`/players/${player.id}`} className="player">
            <span><b>{player.name}</b><small>{teamOf(league, player.teamId).name}</small></span>
            <span className="goals">{goals}<span className="sr"> goals</span></span>
          </Link>
        </li>
      ))}
    </ol>
  );
}
