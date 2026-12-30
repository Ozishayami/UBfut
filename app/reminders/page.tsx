import type { Metadata } from "next";
import Link from "next/link";
import { Badge, MatchRow } from "@/components/match";
import { Remind } from "@/components/remind";
import { getLeague } from "@/lib/data";
import { knownDevice } from "@/lib/device";
import { byKickoff, facultiesOf } from "@/lib/football";
import { followedBy, pushKey } from "@/lib/push";

export const metadata: Metadata = { title: "Reminders" };

export default async function Reminders() {
  const [league, followed] = await Promise.all([getLeague(), knownDevice().then(followedBy)]);
  const matches = league.matches.filter((m) => followed.matches.includes(m.id) && (m.status === "scheduled" || m.status === "postponed")).sort(byKickoff);
  const faculties = facultiesOf(league);
  return (
    <div className="narrow">
      <p className="crumb"><Link href="/more">More</Link></p>
      <h1>Reminders</h1>
      <p className="lede">Follow a faculty and your phone tells you the day before and an hour before every match it or its departments play, and if one is moved. You don’t need an account.</p>
      <ul className="list">
        {faculties.map((t) => (
          <li key={t.id} className="follow">
            <Link href={`/teams/${t.id}`}><Badge team={t} /><b>{t.name}</b></Link>
            <Remind pushKey={pushKey()} kind="faculty" id={t.id} name={t.name} on={followed.faculties.includes(t.id)} />
          </li>
        ))}
      </ul>
      {!faculties.length && <p className="empty">No teams registered yet.</p>}
      {matches.length > 0 && <section><h2>Matches you asked about</h2><ul className="list">{matches.map((m) => <MatchRow key={m.id} match={m} league={league} showDay />)}</ul></section>}
      <p className="muted">Saved for this phone. To be reminded of one match, open it and tap Remind me.</p>
    </div>
  );
}
