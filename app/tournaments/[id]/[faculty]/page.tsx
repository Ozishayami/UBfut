import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/match";
import { Sessions } from "@/components/tournament";
import { getLeague } from "@/lib/data";
import { departmentsOf } from "@/lib/football";

async function load(params: PageProps<"/tournaments/[id]/[faculty]">["params"]) {
  const [league, { id, faculty }] = await Promise.all([getLeague(), params]);
  return {
    league,
    tournament: league.tournaments.find((t) => t.id === id && t.perFaculty),
    faculty: league.teams.find((t) => t.id === faculty && !t.facultyId),
  };
}

export async function generateMetadata({ params }: PageProps<"/tournaments/[id]/[faculty]">): Promise<Metadata> {
  const { tournament, faculty } = await load(params);
  return { title: tournament && faculty ? `${faculty.name} ${tournament.name}` : "Page not found" };
}

export default async function FacultyCup({ params, searchParams }: PageProps<"/tournaments/[id]/[faculty]">) {
  const [{ league, tournament, faculty }, query] = await Promise.all([load(params), searchParams]);
  if (!tournament || !faculty) notFound();
  const departments = departmentsOf(faculty.id, league);
  return (
    <>
      <p className="crumb"><Link href={`/tournaments/${tournament.id}`}>{tournament.name}</Link></p>
      <div className="title"><Badge team={faculty} large /><h1>{faculty.name}</h1></div>
      <section>
        <h2>Departments</h2>
        {departments.length ? (
          <ul className="departments">
            {departments.map((d) => <li key={d.id}><Link href={`/teams/${d.id}`}><Badge team={d} /><span>{d.name}</span></Link></li>)}
          </ul>
        ) : <p className="empty">No departments listed for this faculty yet.</p>}
      </section>
      <div className="faculty-cup">
        <Sessions tournament={tournament} league={league} facultyId={faculty.id} chosen={query.session} path={`/tournaments/${tournament.id}/${faculty.id}`} />
      </div>
    </>
  );
}
