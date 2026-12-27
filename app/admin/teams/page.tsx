import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { TeamFields } from "@/components/team-fields";
import { requireStaff } from "@/lib/auth";
import { getLeague } from "@/lib/data";
import { departmentsOf, facultiesOf } from "@/lib/football";
import { addTeam } from "../actions";

export const metadata: Metadata = { title: "Manage teams" };

export default async function ManageTeams() {
  await requireStaff();
  const league = await getLeague();
  const faculties = facultiesOf(league);
  return (
    <>
      <h1>Faculties and departments</h1>
      <div className="split even">
        <section>
          <h2>Edit or remove</h2>
          {faculties.map((f) => {
            const departments = departmentsOf(f.id, league);
            return (
              <details key={f.id} className="fold">
                <summary>{f.name} <span className="muted">{departments.length}</span></summary>
                <ul className="list more">
                  <li><Link href={`/admin/teams/${f.id}`}><b>{f.name}</b><small>The faculty itself</small></Link></li>
                  {departments.map((d) => <li key={d.id}><Link href={`/admin/teams/${d.id}`}>{d.name}</Link></li>)}
                </ul>
              </details>
            );
          })}
          {!faculties.length && <p className="empty">No faculties yet.</p>}
        </section>
        <section>
          <h2>Add</h2>
          <ActionForm action={addTeam} submit="Add team" className="stack">
            <label>Part of<select name="facultyId"><option value="">Nothing, this is a faculty</option>{faculties.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
            <TeamFields />
          </ActionForm>
        </section>
      </div>
      <p className="back"><Link href="/admin">Staff area</Link></p>
    </>
  );
}
