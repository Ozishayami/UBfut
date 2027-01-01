import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CardForm } from "@/components/card-form";
import { teamOf } from "@/components/match";
import { ShareLink } from "@/components/share-link";
import { candidatesFor, cardBy, entriesOf, isOpen, rulesFor } from "@/lib/cards";
import { getLeague, usingSampleData } from "@/lib/data";
import { byKickoff } from "@/lib/football";
import { formatDay, formatTime } from "@/lib/format";

// The address is the coach's key, so it must not be indexed or passed on to other sites.
export const metadata: Metadata = { title: "Team card", robots: { index: false }, referrer: "no-referrer" };

export default async function TeamCard({ params }: PageProps<"/card/[token]">) {
  const [league, { token }] = await Promise.all([getLeague(), params]);
  const card = usingSampleData() ? undefined : await cardBy(token);
  if (!card) notFound();
  const team = teamOf(league, card.teamId);
  const rules = rulesFor(card.competitionId, league)!;
  const title = <><p className="crumb">{rules.competition.name} {rules.competition.season}</p><h1>{team.name} team card</h1></>;
  if (!isOpen(card.competitionId, league)) return <div className="narrow">{title}<p className="empty">This tournament is over, so the card has closed.</p></div>;
  const [candidates, entries] = await Promise.all([candidatesFor(team.id), entriesOf(card)]);
  const approved = league.squads.some((s) => s.competitionId === card.competitionId && s.teamId === team.id);
  const matches = league.matches.filter((m) => m.competitionId === card.competitionId && [m.homeTeamId, m.awayTeamId].includes(team.id) && (m.status === "scheduled" || m.status === "postponed")).sort(byKickoff);
  const form = (
    <CardForm
      key={card.sentAt?.toISOString() ?? "new"}
      token={token}
      choices={candidates.filter((p) => !rules.level || p.level === rules.level || entries.some((e) => e.id === p.id)).map((p) => ({ id: p.id, name: p.name, position: p.position, level: p.level, approved: p.approved, team: p.teamId === team.id ? null : teamOf(league, p.teamId).name }))}
      sent={{ formation: card.formation, players: entries.map((p) => ({ id: p.id, number: p.shirtNumber, slot: p.slot })) }}
      squadSize={rules.squadSize}
      level={rules.level}
    />
  );
  return (
    <div className="narrow">
      {title}
      {card.status === "open" && <p className="lede">Pick your squad and starting 11, then send the card to your Director of Sports (DOS) to approve.</p>}
      {card.status === "sent" && <p className="notes" role="status"><b>Waiting for your DOS.</b> {approved ? "Your last approved squad stands until they answer." : "You can still change the card until they answer."}</p>}
      {card.status === "returned" && <p className="notes"><b>Sent back by your DOS.</b> {card.note}</p>}
      {card.status === "approved" && <p className="notes"><b>Approved.</b> Choose your starting 11 before each match below.</p>}
      {approved && (
        <section>
          <h2>Match lineups</h2>
          {matches.length ? <ul className="list more">{matches.map((m) => (
            <li key={m.id}><Link href={`/card/${token}/${m.id}`}><b>{teamOf(league, m.homeTeamId).name} v {teamOf(league, m.awayTeamId).name}</b><small>{formatDay(m.kickoff)}, {formatTime(m.kickoff)}. {league.lineups.some((l) => l.matchId === m.id && l.teamId === team.id) ? "Lineup published" : "Lineup not set"}</small></Link></li>
          ))}</ul> : <p className="empty">No matches to play yet.</p>}
        </section>
      )}
      {card.status === "approved" ? <details className="fold"><summary>Change the squad</summary><p className="muted fold-note">Any change goes back to your DOS to approve.</p>{form}</details> : <section><h2 className="sr">Card</h2>{form}</section>}
      <section>
        <h2>Player missing?</h2>
        <p>Ask them to register and choose {team.facultyId ? team.name : `their department in ${team.name}`}, then reload this page.</p>
        <ShareLink path="/join" message="Register as a player on UBfut:" label="Share sign-up link" />
      </section>
      <section><h2>Keep this link private</h2><p>Anyone who has it can change this card. Share it only with someone who helps you pick the team.</p></section>
    </div>
  );
}
