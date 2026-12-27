import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { fullName } from "@/components/match";
import { requireStaff } from "@/lib/auth";
import { TeamOptions } from "@/components/team-options";
import { getLeague } from "@/lib/data";
import { POSITIONS } from "@/lib/format";
import { addPlayer, removePlayer } from "../actions";

export const metadata: Metadata = { title: "Manage players" };

export default async function ManagePlayers() {
  await requireStaff();
  const league = await getLeague();
  return (
    <>
      <h1>Players</h1>
      <div className="split">
        <section>
          <h2>Registered</h2>
          {league.teams.map((t) => {
            const squad = league.players.filter((p) => p.teamId === t.id);
            if (!squad.length) return null;
            return (
              <details key={t.id} className="fold">
                <summary>{fullName(t, league)} <span className="muted">{squad.length}</span></summary>
                <ul className="list">{squad.map((p) => (
                  <li key={p.id} className="event">
                    <span className="shirt">{p.shirtNumber}</span>
                    <span><b>{p.name}</b><small>{POSITIONS[p.position]}, {p.level} level</small></span>
                    <ActionForm action={removePlayer} submit="Remove" quiet confirm={`Remove ${p.name}? Goals they scored stay, without a name.`}><input type="hidden" name="id" value={p.id} /></ActionForm>
                  </li>
                ))}</ul>
              </details>
            );
          })}
          {!league.players.length && <p className="empty">No players registered yet.</p>}
        </section>
        <section>
          <h2>Register player</h2>
          <ActionForm action={addPlayer} submit="Register player" className="stack">
            <label>Full name<input name="name" required autoComplete="off" /></label>
            <label>Team<select name="teamId" required defaultValue=""><option value="" disabled>Choose</option><TeamOptions league={league} /></select></label>
            <label>Shirt number<input type="number" name="shirtNumber" min={1} max={99} required /></label>
            <label>Position<select name="position">{Object.entries(POSITIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            <label>Level<select name="level">{[100, 200, 300, 400, 500, 600, 700, 800, 900].map((l) => <option key={l}>{l}</option>)}</select></label>
          </ActionForm>
          <p className="muted">These details are public. Don’t enter matric or phone numbers.</p>
        </section>
      </div>
      <p className="back"><Link href="/admin">Staff area</Link></p>
    </>
  );
}
