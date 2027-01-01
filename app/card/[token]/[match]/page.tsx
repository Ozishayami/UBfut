import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LineupForm } from "@/components/lineup-form";
import { teamOf } from "@/components/match";
import { cardBy, isOpen, usualLineup } from "@/lib/cards";
import { getLeague, usingSampleData } from "@/lib/data";
import { formatDay, formatTime } from "@/lib/format";
import { squadFor } from "@/lib/squads";

export const metadata: Metadata = { title: "Match lineup", robots: { index: false }, referrer: "no-referrer" };

export default async function CoachLineup({ params }: PageProps<"/card/[token]/[match]">) {
  const [league, { token, match: matchId }] = await Promise.all([getLeague(), params]);
  const card = usingSampleData() ? undefined : await cardBy(token);
  const match = league.matches.find((m) => m.id === matchId);
  if (!card || !match || match.competitionId !== card.competitionId || ![match.homeTeamId, match.awayTeamId].includes(card.teamId) || !isOpen(card.competitionId, league)) notFound();
  const approved = league.squads.some((s) => s.competitionId === card.competitionId && s.teamId === card.teamId);
  const lineup = league.lineups.find((l) => l.matchId === matchId && l.teamId === card.teamId) ?? (await usualLineup(card.competitionId, card.teamId));
  return (
    <div className="article">
      <h1>{teamOf(league, card.teamId).name} lineup</h1>
      <p className="lede">{teamOf(league, match.homeTeamId).name} v {teamOf(league, match.awayTeamId).name}, {formatDay(match.kickoff)} at {formatTime(match.kickoff)}</p>
      {!approved ? <p className="empty">Your squad has to be approved first.</p>
        : match.status !== "scheduled" && match.status !== "postponed" ? <p className="empty">This match has started. Ask the match staff to change the lineup.</p>
        : <LineupForm matchId={matchId} teamId={card.teamId} squad={squadFor(league, card.competitionId, card.teamId)} lineup={lineup} token={token} />}
      <p className="back"><Link href={`/card/${token}`}>Back to your card</Link></p>
    </div>
  );
}
