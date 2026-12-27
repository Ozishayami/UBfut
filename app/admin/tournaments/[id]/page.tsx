import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { TournamentFields } from "@/components/tournament-fields";
import { requireStaff } from "@/lib/auth";
import { getLeague } from "@/lib/data";
import { sessionsOf } from "@/lib/football";
import { addSession, saveTournament } from "../../actions";

export const metadata: Metadata = { title: "Manage tournament" };

export default async function ManageTournament({ params }: PageProps<"/admin/tournaments/[id]">) {
  await requireStaff();
  const [league, { id }] = await Promise.all([getLeague(), params]);
  const tournament = league.tournaments.find((t) => t.id === id);
  if (!tournament) notFound();
  const sessions = sessionsOf(id, league);
  return (
    <>
      <h1>{tournament.name}</h1>
      <div className="split even">
        <section>
          <h2>Details</h2>
          <ActionForm action={saveTournament} submit="Save details" className="stack" keep>
            <input type="hidden" name="id" value={id} />
            <TournamentFields tournament={tournament} />
          </ActionForm>
          <p className="muted">Anything left blank isn’t shown.</p>
        </section>
        <section>
          <h2>Add a session</h2>
          {league.teams.length < 2 ? <p className="empty">Add at least two teams first. <Link href="/admin/teams">Teams</Link></p> : (
            <ActionForm action={addSession} submit="Add session" className="stack">
              <input type="hidden" name="tournamentId" value={id} />
              <label>Session<input name="season" required maxLength={20} placeholder="2026/27" /></label>
              <label>Name, if different<input name="name" maxLength={60} placeholder={tournament.name} /></label>
              <label>Format<select name="format"><option value="league">League table</option><option value="knockout">Knockout</option></select></label>
              <label>Minutes per half<input type="number" name="halfMinutes" min={5} max={45} defaultValue={45} required /></label>
              <fieldset><legend>Teams taking part</legend>{league.teams.map((t) => <label key={t.id} className="check"><input type="checkbox" name="teamIds" value={t.id} /> {t.name}</label>)}</fieldset>
            </ActionForm>
          )}
          <p className="muted">{sessions.length ? `Already added: ${sessions.map((c) => `${c.name} ${c.season}`).join(", ")}.` : "No sessions yet."}</p>
        </section>
      </div>
      <p className="back"><Link href="/admin/tournaments">All tournaments</Link></p>
    </>
  );
}
