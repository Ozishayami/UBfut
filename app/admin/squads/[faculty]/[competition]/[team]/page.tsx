import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { teamOf } from "@/components/match";
import { takeOff } from "@/app/squad-actions";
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
  const fields = <><input type="hidden" name="teamId" value={teamId} /><input type="hidden" name="competitionId" value={competition} /></>;
  const list = (players: CardEntry[]) => (
    <ul className="list">{players.map((p) => (
      <li key={p.id} className="event">
        <span className="shirt">{p.shirtNumber}</span>
        <span><b>{p.name}</b><small>{[p.teamId !== teamId && teamOf(league, p.teamId).name, POSITIONS[p.position], `${p.level} level`].filter(Boolean).join(", ")}</small>{!p.signedUp && <small>Hasn’t signed up</small>}</span>
        <ActionForm action={takeOff} submit="Take off" quiet confirm={`Take ${p.name} off this card?`}>{fields}<input type="hidden" name="id" value={p.id} /></ActionForm>
      </li>
    ))}</ul>
  );
  const starters = entries.filter((p) => p.slot !== null).sort((a, b) => a.slot! - b.slot!);
  return (
    <div className="narrow">
      <p className="crumb">{rules.competition.name} {rules.competition.season}</p>
      <h1>{team.name} team card</h1>
      <p className="lede">Picked by the coach. If someone here doesn’t belong to your faculty, take them off.</p>
      <section><h2>Starting {starters.length}, {card.formation}</h2>{list(starters)}</section>
      <section><h2>Shortlisted</h2>{entries.length > starters.length ? list(entries.filter((p) => p.slot === null)) : <p className="empty">Nobody else named.</p>}</section>
      <p className="back"><Link href={`/admin/squads/${faculty}`}>Back to your teams</Link></p>
    </div>
  );
}
