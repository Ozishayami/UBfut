import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Form } from "@/components/match";
import { getLeague } from "@/lib/data";
import { form } from "@/lib/football";

export const metadata: Metadata = { title: "Teams" };

export default async function Teams() {
  const league = await getLeague();
  const teams = [...league.teams].sort((a, b) => a.name.localeCompare(b.name));
  return (
    <>
      <h1>Teams</h1>
      {!teams.length && <p className="empty">No teams registered yet.</p>}
      <ul className="list">
        {teams.map((t) => (
          <li key={t.id}>
            <Link href={`/teams/${t.id}`} className="team">
              <Badge team={t} large />
              <span><b>{t.name}</b><small>{league.players.filter((p) => p.teamId === t.id).length} registered players</small></span>
              <Form results={form(t.id, league)} />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
