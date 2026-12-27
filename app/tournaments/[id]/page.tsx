import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LiveRefresh } from "@/components/live-refresh";
import { Badge } from "@/components/match";
import { CupStatus, Details, Sessions } from "@/components/tournament";
import { getLeague } from "@/lib/data";
import { departmentsOf, facultiesOf } from "@/lib/football";
import { formatDay } from "@/lib/format";

export async function generateMetadata({ params }: PageProps<"/tournaments/[id]">): Promise<Metadata> {
  const [league, { id }] = await Promise.all([getLeague(), params]);
  return { title: league.tournaments.find((t) => t.id === id)?.name ?? "Tournament not found" };
}

export default async function TournamentPage({ params, searchParams }: PageProps<"/tournaments/[id]">) {
  const [league, { id }, query] = await Promise.all([getLeague(), params, searchParams]);
  const tournament = league.tournaments.find((t) => t.id === id);
  if (!tournament) notFound();
  const news = league.news.filter((n) => n.tournamentId === id).slice(0, 5);
  return (
    <>
      <h1>{tournament.name}</h1>
      {tournament.perFaculty ? (
        <>
          <LiveRefresh />
          {tournament.about && <p className="about">{tournament.about}</p>}
          <section>
            <h2>Choose a faculty</h2>
            <ul className="list">
              {facultiesOf(league).map((f) => {
                const count = departmentsOf(f.id, league).length;
                return (
                  <li key={f.id}>
                    <Link href={`/tournaments/${id}/${f.id}`} className="team">
                      <Badge team={f} large />
                      <span><b>{f.name}</b><small><CupStatus tournament={tournament} league={league} facultyId={f.id} fallback={count === 1 ? "1 department" : count ? `${count} departments` : "No departments listed"} /></small></span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      ) : (
        <Sessions tournament={tournament} league={league} chosen={query.session} path={`/tournaments/${id}`}><Details tournament={tournament} /></Sessions>
      )}
      {news.length > 0 && <section><h2>News</h2><ul className="list more">{news.map((n) => <li key={n.id}><Link href={`/news/${n.id}`}><b>{n.title}</b><small>{formatDay(n.publishedAt)}</small></Link></li>)}</ul></section>}
    </>
  );
}
