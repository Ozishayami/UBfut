import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { requireStaff } from "@/lib/auth";
import { getLeague } from "@/lib/data";
import { addTeam } from "../actions";

export const metadata: Metadata = { title: "Manage teams" };

export default async function ManageTeams() {
  await requireStaff();
  const league = await getLeague();
  return (
    <>
      <h1>Teams</h1>
      <div className="article">
        <section>
          <h2>Add team</h2>
          <ActionForm action={addTeam} submit="Add team" className="stack">
            <label>Name<input name="name" required placeholder="Engineering" /></label>
            <label>Short code<input name="code" required minLength={2} maxLength={4} placeholder="ENG" /></label>
            <label>Colour<input type="color" name="color" defaultValue="#1f5fbf" /></label>
          </ActionForm>
          <p className="muted">{league.teams.length ? `Already added: ${league.teams.map((t) => t.name).join(", ")}.` : "No teams yet."}</p>
        </section>
      </div>
      <p className="back"><Link href="/admin">Staff area</Link></p>
    </>
  );
}
