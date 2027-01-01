import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { PlayerList } from "@/components/players";
import { TeamOptions } from "@/components/team-options";
import { getLeague } from "@/lib/data";

export const metadata: Metadata = { title: "Registered players" };

/** Lets "Ehigie" find "Ẹhigie". */
const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export default async function Players({ searchParams }: PageProps<"/players">) {
  const [league, query] = await Promise.all([getLeague(), searchParams]);
  const q = typeof query.q === "string" ? query.q.trim() : "";
  const teamId = typeof query.team === "string" ? query.team : "";
  const players = league.players
    .filter((p) => (!teamId || p.teamId === teamId) && fold(p.name).includes(fold(q)))
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <>
      <h1>Registered players</h1>
      <p className="lede">Play for your department or faculty? <Link href="/join">Register as a player</Link></p>
      <Form action="/players" className="search" key={`${q}|${teamId}`}>
        <label>Name<input type="search" name="q" defaultValue={q} autoComplete="off" /></label>
        <label>Team
          <select name="team" defaultValue={teamId}>
            <option value="">All teams</option>
            <TeamOptions league={league} withPlayers />
          </select>
        </label>
        <button type="submit">Search</button>
      </Form>
      <p className="muted" role="status">{players.length === 1 ? "1 player" : `${players.length} players`}</p>
      {players.length ? <PlayerList players={players} league={league} showTeam /> : <p className="empty">No registered player matches that search. Try part of the name, or all teams.</p>}
    </>
  );
}
