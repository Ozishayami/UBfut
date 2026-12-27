import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { TeamFields } from "@/components/team-fields";
import { requireStaff } from "@/lib/auth";
import { getLeague } from "@/lib/data";
import { removeTeam, saveTeam } from "../../actions";

export const metadata: Metadata = { title: "Edit team" };

export default async function EditTeam({ params }: PageProps<"/admin/teams/[id]">) {
  await requireStaff();
  const [league, { id }] = await Promise.all([getLeague(), params]);
  const team = league.teams.find((t) => t.id === id);
  if (!team) notFound();
  return (
    <div className="article">
      <h1>{team.name}</h1>
      <ActionForm action={saveTeam} submit="Save details" className="stack" keep>
        <input type="hidden" name="id" value={id} />
        <TeamFields team={team} />
      </ActionForm>
      <div className="steps">
        <ActionForm action={removeTeam} submit="Remove team" quiet confirm={`Remove ${team.name}?`}><input type="hidden" name="id" value={id} /></ActionForm>
      </div>
      <p className="back"><Link href="/admin/teams">All faculties and departments</Link></p>
    </div>
  );
}
