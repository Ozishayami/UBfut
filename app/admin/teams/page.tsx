import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { requireStaff } from "@/lib/auth";
import { getLeague } from "@/lib/data";
import { addTeam, addTournament } from "../actions";

export const metadata: Metadata = { title: "Manage teams and tournaments" };

export default async function ManageTeams() {
  await requireStaff();
  const league = await getLeague();
  return (
    <>
      <h1>Teams and tournaments</h1>
      <div className="split even">
        <section>
          <h2>Add team</h2>
          <ActionForm action={addTeam} submit="Add team" className="stack">
            <label>Name<input name="name" required placeholder="Engineering" /></label>
            <label>Short code<input name="code" required minLength={2} maxLength={4} placeholder="ENG" /></label>
            <label>Colour<input type="color" name="color" defaultValue="#1f5fbf" /></label>
          </ActionForm>
          <p className="muted">{league.teams.length ? `Already added: ${league.teams.map((t) => t.name).join(", ")}.` : "No teams yet."}</p>
        </section>
        <section>
          <h2>Add tournament</h2>
          <ActionForm action={addTournament} submit="Add tournament" className="stack">
            <label>Name<input name="name" required /></label>
            <label>Season<input name="season" required placeholder="2026/27" /></label>
            <label>Format<select name="format"><option value="league">League table</option><option value="knockout">Knockout</option></select></label>
            <label>Minutes per half<input type="number" name="halfMinutes" min={5} max={45} defaultValue={45} required /></label>
            <fieldset><legend>Teams taking part</legend>{league.teams.map((t) => <label key={t.id} className="check"><input type="checkbox" name="teamIds" value={t.id} /> {t.name}</label>)}</fieldset>
          </ActionForm>
          <p className="muted">{league.competitions.length ? `Already added: ${league.competitions.map((c) => `${c.name} ${c.season}`).join(", ")}.` : "No tournaments yet."}</p>
        </section>
      </div>
      <p className="back"><Link href="/admin">Staff area</Link></p>
    </>
  );
}
