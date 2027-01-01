import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { getLeague } from "@/lib/data";
import { getSql } from "@/lib/db";
import { facultiesOf } from "@/lib/football";

export const metadata: Metadata = { title: "Team cards" };

/** Where an admin steps in for a faculty whose DOS can't. */
export default async function Squads() {
  const staff = await requireStaff();
  const [league, waiting] = await Promise.all([getLeague(), getSql()<{ facultyId: string; players: number }[]>`
    select f.id as faculty_id,
      (select count(*)::int from players p join teams t on t.id = p.team_id join player_accounts a on a.player_id = p.id where not p.approved and f.id in (t.id, t.faculty_id)) as players
    from teams f where f.faculty_id is null and not guest`]);
  return (
    <>
      <h1>Team cards and players</h1>
      <p className="lede">Each faculty’s Director of Sports looks after their own. An admin can step in for any of them.</p>
      {staff.admin ? (
        <ul className="list more">
          {facultiesOf(league).map((f) => {
            const n = waiting.find((w) => w.facultyId === f.id);
            return <li key={f.id}><Link href={`/admin/squads/${f.id}`}><b>{f.name}</b><small>{n?.players ? `${n.players} signed up and not called up yet` : "Everyone who signed up has been called up"}</small></Link></li>;
          })}
        </ul>
      ) : <p className="empty">Only an admin or a faculty’s own Director of Sports can open these.</p>}
      <p className="back"><Link href="/admin">Staff area</Link></p>
    </>
  );
}
