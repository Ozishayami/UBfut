import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { TournamentFields } from "@/components/tournament-fields";
import { requireStaff } from "@/lib/auth";
import { getLeague } from "@/lib/data";
import { sessionsOf } from "@/lib/football";
import { addTournament } from "../actions";

export const metadata: Metadata = { title: "Manage tournaments" };

export default async function ManageTournaments() {
  await requireStaff();
  const league = await getLeague();
  return (
    <>
      <h1>Tournaments</h1>
      <div className="split even">
        <section>
          <h2>Always listed</h2>
          <ul className="list more">
            {league.tournaments.map((t) => {
              const seasons = sessionsOf(t.id, league).map((c) => c.season);
              return <li key={t.id}><Link href={`/admin/tournaments/${t.id}`}><b>{t.name}</b><small>{seasons.length ? `Sessions: ${[...new Set(seasons)].join(", ")}` : "No sessions yet"}{!t.about && ". Nothing written about it yet"}</small></Link></li>;
            })}
          </ul>
        </section>
        <section>
          <h2>Add another tournament</h2>
          <ActionForm action={addTournament} submit="Add tournament" className="stack"><TournamentFields /></ActionForm>
        </section>
      </div>
      <p className="back"><Link href="/admin">Staff area</Link></p>
    </>
  );
}
