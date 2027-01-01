import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { PlayerFields } from "@/components/player-fields";
import { dropPlayer, savePlayer } from "@/app/squad-actions";
import { requireFaculty } from "@/lib/auth";
import { getLeague } from "@/lib/data";
import { departmentsOf } from "@/lib/football";
import { canPlayFor } from "@/lib/squads";

export const metadata: Metadata = { title: "Player details" };

export default async function EditPlayer({ params }: PageProps<"/admin/squads/[faculty]/player/[id]">) {
  const { faculty, id } = await params;
  await requireFaculty(faculty);
  const league = await getLeague();
  const player = league.players.find((p) => p.id === id);
  if (player && !canPlayFor(player, faculty, league)) notFound();
  const teams = [league.teams.find((t) => t.id === faculty)!, ...departmentsOf(faculty, league)];
  return (
    <div className="narrow">
      {player ? (
        <>
          <h1>{player.name}</h1>
          <ActionForm action={savePlayer} submit="Save details" className="stack" keep>
            <input type="hidden" name="id" value={id} />
            <PlayerFields player={player} teams={teams.map((t) => <option key={t.id} value={t.id}>{t.id === faculty ? `${t.name} faculty` : t.name}</option>)} />
          </ActionForm>
          <section><h2>Remove</h2><ActionForm action={dropPlayer} submit="Remove player" quiet confirm={`Remove ${player.name}? Goals they scored stay, without a name.`}><input type="hidden" name="id" value={id} /></ActionForm></section>
        </>
      ) : <><h1>Player removed</h1><p className="empty">This player is no longer registered.</p></>}
      <p className="back"><Link href={`/admin/squads/${faculty}`}>Back to your teams</Link></p>
    </div>
  );
}
