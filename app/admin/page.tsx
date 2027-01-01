import type { Metadata } from "next";
import Link from "next/link";
import { MatchState, teamOf } from "@/components/match";
import { requireStaff } from "@/lib/auth";
import { waiting } from "@/lib/bookings";
import { getLeague } from "@/lib/data";
import { dayKey } from "@/lib/days";
import { byKickoff, isLive, score } from "@/lib/football";
import { formatDay } from "@/lib/format";
import type { Match } from "@/lib/types";
import { logOut } from "./actions";

export const metadata: Metadata = { title: "Staff area" };

const LINKS = [
  ["/admin/fixtures", "Fixtures", "Add or remove matches"],
  ["/admin/squads", "Team cards", "Coaches’ links, squads and sign-ups in each faculty"],
  ["/admin/players", "Players", "See or add registered players"],
  ["/admin/tournaments", "Tournaments", "Write each cup’s details and set up its sessions"],
  ["/admin/teams", "Faculties and departments", "Add, rename or remove them"],
  ["/admin/bookings", "Pitch bookings", "Answer requests, set hours and price, see the history"],
  ["/admin/postponements", "Requests to postpone", "Approve or decline them"],
  ["/admin/best-xi", "Best XI", "Nominees and voting for the end of the session"],
  ["/admin/news", "News", "Publish stories"],
  ["/admin/staff", "Staff", "Admins, and each faculty’s Director of Sports"],
] as const;

export default async function Admin() {
  const staff = await requireStaff();
  const [league, counts] = await Promise.all([getLeague(), waiting(dayKey(new Date()))]);
  const open: Partial<Record<string, number>> = { "/admin/bookings": counts.bookings, "/admin/postponements": counts.postponements };
  const sorted = [...league.matches].sort(byKickoff);
  const groups: [string, Match[]][] = [
    ["Live now", sorted.filter(isLive)],
    ["To play", sorted.filter((m) => m.status === "scheduled" || m.status === "postponed").slice(0, 10)],
    ["Recently finished", sorted.filter((m) => m.status === "finished").reverse().slice(0, 5)],
  ];
  return (
    <>
      <h1>Staff area</h1>
      <div className="head"><p>Signed in as {staff.name}{staff.admin && ", admin"}</p><form action={logOut}><button type="submit" className="quiet">Sign out</button></form></div>
      <div className="split">
        <div>
          {groups.map(([title, matches]) => matches.length > 0 && (
            <section key={title}>
              <h2>{title}</h2>
              <ul className="list more">
                {matches.map((m) => {
                  const s = score(m, league.events);
                  const middle = isLive(m) || m.status === "finished" ? `${s.home}–${s.away}` : "v";
                  return <li key={m.id}><Link href={`/admin/matches/${m.id}`}><b>{teamOf(league, m.homeTeamId).name} {middle} {teamOf(league, m.awayTeamId).name}</b><small>{formatDay(m.kickoff)}, <MatchState match={m} /></small></Link></li>;
                })}
              </ul>
            </section>
          ))}
          {!sorted.length && <p className="empty">No matches yet. Set up a tournament session, then add fixtures.</p>}
        </div>
        <section><h2>Manage</h2><ul className="list more">{LINKS.map(([href, title, note]) => <li key={href}><Link href={href}><b>{title}</b><small>{open[href] ? `${open[href]} waiting for an answer` : note}</small></Link></li>)}</ul></section>
      </div>
    </>
  );
}
