import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { TimingFields } from "@/components/timing-fields";
import { TournamentFields } from "@/components/tournament-fields";
import { requireStaff } from "@/lib/auth";
import { getLeague } from "@/lib/data";
import { departmentsOf, facultiesOf, sessionsOf } from "@/lib/football";
import { TOURNAMENT } from "@/lib/schedule";
import type { Team } from "@/lib/types";
import { addSession, saveSessionTiming, saveTournament } from "../../actions";

export const metadata: Metadata = { title: "Manage tournament" };

const Checks = ({ teams, checked }: { teams: Team[]; checked?: boolean }) =>
  teams.map((t) => <label key={t.id} className="check"><input type="checkbox" name="teamIds" value={t.id} defaultChecked={checked} /> {t.name}</label>);

export default async function ManageTournament({ params, searchParams }: PageProps<"/admin/tournaments/[id]">) {
  await requireStaff();
  const [league, { id }, query] = await Promise.all([getLeague(), params, searchParams]);
  const tournament = league.tournaments.find((t) => t.id === id);
  if (!tournament) notFound();
  const faculties = facultiesOf(league);
  const faculty = tournament.perFaculty ? faculties.find((f) => f.id === query.faculty) : undefined;
  const sessions = sessionsOf(id, league, faculty?.id);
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
          <h2>{faculty ? `Add a session for ${faculty.name}` : "Add a session"}</h2>
          {tournament.perFaculty && !faculty ? (
            <>
              <p className="muted">Each faculty has its own. Choose one.</p>
              <ul className="list more">{faculties.map((f) => <li key={f.id}><Link href={`/admin/tournaments/${id}?faculty=${f.id}`}>{f.name}</Link></li>)}</ul>
            </>
          ) : (
            <ActionForm key={faculty?.id} action={addSession} submit="Add session" className="stack">
              <input type="hidden" name="tournamentId" value={id} />
              {faculty && <input type="hidden" name="facultyId" value={faculty.id} />}
              <label>Session<input name="season" required maxLength={20} placeholder="2026/27" /></label>
              <label>Name, if different<input name="name" maxLength={60} placeholder={faculty ? `${faculty.name} ${tournament.name}` : tournament.name} /></label>
              <label>Format<select name="format"><option value="league">League table</option><option value="knockout">Knockout</option></select></label>
              <TimingFields timing={TOURNAMENT} />
              <fieldset>
                <legend>Teams taking part</legend>
                <Checks teams={faculty ? departmentsOf(faculty.id, league) : faculties} checked={!!faculty} />
                {!faculty && faculties.map((f) => {
                  const departments = departmentsOf(f.id, league);
                  return departments.length > 0 && <details key={f.id}><summary>{f.name} departments</summary><Checks teams={departments} /></details>;
                })}
              </fieldset>
            </ActionForm>
          )}
                  </section>
      </div>
      {sessions.length > 0 && (
        <section>
          <h2>Match length</h2>
          <div className="split even">
            {sessions.map((c) => (
              <div key={c.id}>
                <h3>{c.name} {c.season}</h3>
                <ActionForm action={saveSessionTiming} submit="Save length" className="stack" keep><input type="hidden" name="id" value={c.id} /><TimingFields timing={c} /></ActionForm>
              </div>
            ))}
          </div>
          <p className="muted">This changes matches still to play. One match can be given its own length on its page.</p>
        </section>
      )}
      <p className="back"><Link href={faculty ? `/admin/tournaments/${id}` : "/admin/tournaments"}>{faculty ? "All faculties" : "All tournaments"}</Link></p>
    </>
  );
}
