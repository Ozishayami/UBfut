import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LineupForm } from "@/components/lineup-form";
import { teamOf } from "@/components/match";
import { requireStaff } from "@/lib/auth";
import { getLeague } from "@/lib/data";

export const metadata: Metadata = { title: "Set lineup" };

export default async function SetLineup({ params }: PageProps<"/admin/matches/[id]/lineup/[team]">) {
  await requireStaff();
  const [league, { id, team: teamId }] = await Promise.all([getLeague(), params]);
  const match = league.matches.find((m) => m.id === id);
  if (!match || ![match.homeTeamId, match.awayTeamId].includes(teamId)) notFound();
  const team = teamOf(league, teamId);
  const squad = league.players.filter((p) => p.teamId === teamId);
  const locked = league.substitutions.some((s) => s.matchId === id && s.teamId === teamId);
  return (
    <div className="article">
      <h1>{team.name} lineup</h1>
      {locked ? <p className="empty">Substitutions have been made. Remove them on the match page to change this lineup.</p>
        : squad.length ? <LineupForm key={`${id}-${teamId}`} matchId={id} teamId={teamId} squad={squad} lineup={league.lineups.find((l) => l.matchId === id && l.teamId === teamId)} />
        : <p className="empty">This team has no registered players. <Link href="/admin/players">Register players</Link></p>}
      <p className="back"><Link href={`/admin/matches/${id}`}>Back to match</Link></p>
    </div>
  );
}
