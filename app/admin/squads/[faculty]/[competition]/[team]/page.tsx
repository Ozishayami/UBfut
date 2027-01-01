import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { teamOf } from "@/components/match";
import { answerCard } from "@/app/squad-actions";
import { requireFaculty } from "@/lib/auth";
import { cardOf, entriesOf, rulesFor, type CardEntry } from "@/lib/cards";
import { getLeague } from "@/lib/data";
import { POSITIONS } from "@/lib/format";

export const metadata: Metadata = { title: "Team card" };

export default async function ReadCard({ params }: PageProps<"/admin/squads/[faculty]/[competition]/[team]">) {
  const { faculty, competition, team: teamId } = await params;
  await requireFaculty(faculty);
  const league = await getLeague();
  const team = league.teams.find((t) => t.id === teamId && (t.id === faculty || t.facultyId === faculty));
  const [card, rules] = [team && (await cardOf(competition, teamId)), rulesFor(competition, league)];
  if (!team || !card?.sentAt || !rules) notFound();
  const entries = await entriesOf(card);
  const list = (players: CardEntry[]) => (
    <ul className="list">{players.map((p) => (
      <li key={p.id} className="event">
        <span className="shirt">{p.shirtNumber}</span>
        <span><b>{p.name}</b><small>{[p.teamId !== teamId && teamOf(league, p.teamId).name, POSITIONS[p.position], `${p.level} level`].filter(Boolean).join(", ")}</small>{!p.approved && <small className="new">{p.signedUp ? "Not verified yet" : "Added by the coach, hasn’t signed up"}</small>}</span>
      </li>
    ))}</ul>
  );
  const fresh = entries.filter((p) => !p.approved).length;
  const fields = <><input type="hidden" name="teamId" value={teamId} /><input type="hidden" name="competitionId" value={competition} /><input type="hidden" name="sentAt" value={card.sentAt.toISOString()} /></>;
  const starters = entries.filter((p) => p.slot !== null).sort((a, b) => a.slot! - b.slot!);
  return (
    <div className="narrow">
      <p className="crumb">{rules.competition.name} {rules.competition.season}</p>
      <h1>{team.name} team card</h1>
      {card.status === "approved" && <p className="notes"><b>Approved</b> by {card.approvedBy}.</p>}
      {card.status === "returned" && <p className="notes"><b>Sent back.</b> {card.note}</p>}
      <section><h2>Starting {starters.length}, {card.formation}</h2>{list(starters)}</section>
      <section><h2>Shortlisted</h2>{entries.length > starters.length ? list(entries.filter((p) => p.slot === null)) : <p className="empty">Nobody else named.</p>}</section>
      {card.status === "sent" && (
        <section>
          <h2>Your answer</h2>
          {fresh > 0 && <p>{fresh === 1 ? "1 player here isn’t" : `${fresh} players here aren’t`} verified yet. Approving the card confirms they belong to your faculty.</p>}
          <ActionForm action={answerCard} submit="Approve card">{fields}<input type="hidden" name="answer" value="approve" /></ActionForm>
          <ActionForm action={answerCard} submit="Send back" quiet className="stack">{fields}<label>What to change<textarea name="note" rows={3} required maxLength={300} placeholder="Number 7 isn’t in this department." /></label></ActionForm>
        </section>
      )}
      <p className="back"><Link href={`/admin/squads/${faculty}`}>Back to your teams</Link></p>
    </div>
  );
}
