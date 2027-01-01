import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LineupForm } from "@/components/lineup-form";
import { teamOf } from "@/components/match";
import { requireStaff } from "@/lib/auth";
import { usualLineup } from "@/lib/cards";
import { getLeague } from "@/lib/data";
import { squadFor } from "@/lib/squads";

export const metadata: Metadata = { title: "Set lineup" };

export default async function SetLineup({ params }: PageProps<"/admin/matches/[id]/lineup/[team]">) {
  await requireStaff();
  const [league, { id, team: teamId }] = await Promise.all([getLeague(), params]);
  const match = league.matches.find((m) => m.id === id);
  if (!match || ![match.homeTeamId, match.awayTeamId].includes(teamId)) notFound();
  const team = teamOf(league, teamId);
  const squad = squadFor(league, match.competitionId, teamId);
  const locked = league.substitutions.some((s) => s.matchId === id && s.teamId === teamId);
  const lineup = league.lineups.find((l) => l.matchId === id && l.teamId === teamId) ?? (await usualLineup(match.competitionId, teamId));
  return (
    <div className="article">
      <h1>{team.name} lineup</h1>
      {locked ? <p className="empty">Substitutions have been made. Remove them on the match page to change this lineup.</p>
        : squad.length ? <LineupForm key={`${id}-${teamId}`} matchId={id} teamId={teamId} squad={squad} lineup={lineup} />
        : <p className="empty">This team has no approved card or registered players yet. <Link href="/admin/squads">Team cards</Link></p>}
      <p className="back"><Link href={`/admin/matches/${id}`}>Back to match</Link></p>
    </div>
  );
}
