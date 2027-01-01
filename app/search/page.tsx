import type { Metadata } from "next";
import Link from "next/link";
import { teamOf, fullName } from "@/components/match";
import { getLeague } from "@/lib/data";
import { facultiesOf } from "@/lib/football";
import { formatDay, POSITIONS } from "@/lib/format";
import { statsOf } from "@/lib/squads";
import type { Player } from "@/lib/types";

export const metadata: Metadata = { title: "Search" };

const MOST = 20;
/** "deans" finds "Dean’s", and "osagie" finds "Ọsagie". */
const plain = (s: string) => s.normalize("NFD").replace(/[\p{M}’']/gu, "").toLowerCase();

export default async function Search({ searchParams }: PageProps<"/search">) {
  const [league, query] = await Promise.all([getLeague(), searchParams]);
  const q = typeof query.q === "string" ? query.q.trim().slice(0, 80) : "";
  const terms = plain(q).split(/\s+/).filter(Boolean);
  const hit = (s: string) => terms.length > 0 && terms.every((t) => plain(s).includes(t));
  const playerNote = (p: Player) => {
    const s = statsOf(p.id, league);
    return `${fullName(teamOf(league, p.teamId), league)}. ${POSITIONS[p.position]}, ${s.matches.length === 1 ? "1 match" : `${s.matches.length} matches`}, ${s.goals === 1 ? "1 goal" : `${s.goals} goals`}`;
  };
  const groups: [string, { href: string; name: string; note: string }[]][] = [
    ["Teams", league.teams.filter((t) => hit(fullName(t, league))).map((t) => ({ href: `/teams/${t.id}`, name: t.name, note: t.facultyId ? teamOf(league, t.facultyId).name : "Faculty" }))],
    ["Tournaments", league.tournaments.flatMap((t) => [
      { href: `/tournaments/${t.id}`, name: t.name, note: t.openTo },
      ...(t.perFaculty ? facultiesOf(league) : []).map((f) => ({ href: `/tournaments/${t.id}/${f.id}`, name: `${f.name} ${t.name}`, note: "" })),
    ]).filter((t) => hit(t.name))],
    ["Players", league.players.filter((p) => hit(p.name)).map((p) => ({ href: `/players/${p.id}`, name: p.name, note: playerNote(p) }))],
    ["News", league.news.filter((n) => hit(n.title)).map((n) => ({ href: `/news/${n.id}`, name: n.title, note: formatDay(n.publishedAt) }))],
  ];
  const found = groups.filter(([, list]) => list.length);
  return (
    <div className="narrow">
      <h1>Search</h1>
      <form action="/search" className="find" role="search">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.5 4a6.5 6.5 0 100 13 6.5 6.5 0 000-13zM15.5 15.5L20 20" /></svg>
        <input key={q} type="search" name="q" defaultValue={q} aria-label="Search" placeholder="Team, player, tournament or news" autoFocus={!q} enterKeyHint="search" />
      </form>
      {found.map(([title, list]) => (
        <section key={title}>
          <h2>{title}</h2>
          <ul className="list more">{list.slice(0, MOST).map((r) => <li key={r.href}><Link href={r.href}><b>{r.name}</b>{r.note && <small>{r.note}</small>}</Link></li>)}</ul>
          {list.length > MOST && <p className="muted">Showing {MOST} of {list.length}. Type more of the name to narrow it down.</p>}
        </section>
      ))}
      {q && !found.length && <p className="empty">Nothing matches “{q}”.</p>}
    </div>
  );
}
