import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { ShareLink } from "@/components/share-link";
import { approvePlayers, declinePlayer, makeCards, replaceLink, samePlayer } from "@/app/squad-actions";
import { requireFaculty } from "@/lib/auth";
import { isOpen, type Card } from "@/lib/cards";
import { getLeague } from "@/lib/data";
import { getSql } from "@/lib/db";
import { departmentsOf } from "@/lib/football";
import { POSITIONS } from "@/lib/format";
import { accountCode } from "@/lib/squads";
import type { Player } from "@/lib/types";
import { logOut } from "../../actions";

export const metadata: Metadata = { title: "Team cards" };

const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const details = (p: Player) => `${POSITIONS[p.position]}, ${p.level} level`;

export default async function FacultySquads({ params }: PageProps<"/admin/squads/[faculty]">) {
  const { faculty: id } = await params;
  const staff = await requireFaculty(id);
  const league = await getLeague();
  const faculty = league.teams.find((t) => t.id === id && !t.facultyId);
  if (!faculty) notFound();
  const teams = [faculty, ...departmentsOf(id, league)];
  const sql = getSql();
  const [players, cards] = await Promise.all([
    sql<(Player & { approved: boolean; signedUp: boolean })[]>`
      select p.id, p.team_id, p.name, p.position, p.level, p.approved, exists (select 1 from player_accounts a where a.player_id = p.id) as signed_up
      from players p where p.team_id in ${sql(teams.map((t) => t.id))} order by p.name`,
    sql<Card[]>`select * from cards where team_id in ${sql(teams.map((t) => t.id))}`,
  ]);
  const sessions = league.competitions.filter((c) => isOpen(c.id, league)).map((c) => ({ ...c, entered: teams.filter((t) => c.teamIds.includes(t.id)) })).filter((c) => c.entered.length);
  const waiting = players.filter((p) => !p.approved && p.signedUp);
  const facultyId = <input type="hidden" name="facultyId" value={id} />;
  return (
    <>
      <h1>{faculty.name}</h1>
      <div className="head"><p>Signed in as {staff.name}{staff.facultyId && ", Director of Sports"}</p><form action={logOut}><button type="submit" className="quiet">Sign out</button></form></div>
      <div className="split even">
        <div>
          <section>
            <h2>Team cards</h2>
            {sessions.map((c) => {
              const missing = c.entered.filter((t) => !cards.some((x) => x.competitionId === c.id && x.teamId === t.id));
              return (
                <div key={c.id} className="session">
                  <h3>{c.name} {c.season}</h3>
                  {missing.length > 0 && <ActionForm action={makeCards} submit={missing.length === 1 ? "Make the team card" : `Make ${missing.length} team cards`}>{facultyId}<input type="hidden" name="competitionId" value={c.id} /></ActionForm>}
                  <ul className="list">
                    {c.entered.filter((t) => !missing.includes(t)).map((t) => {
                      const card = cards.find((x) => x.competitionId === c.id && x.teamId === t.id)!;
                      return (
                        <li key={t.id} className="card-row">
                          <div className="head"><b>{t.name}</b><small className="pill">{card.status === "sent" ? "Squad published" : "With the coach"}</small></div>
                          {card.sentAt && <Link className="button quiet" href={`/admin/squads/${id}/${c.id}/${t.id}`}>See the squad</Link>}
                          <details>
                            <summary>Coach’s link</summary>
                            <ShareLink path={`/card/${card.token}`} message={`${t.name} team card for the ${c.name}. Pick your squad and starting 11, then publish:`} label="Send on WhatsApp" />
                            <ActionForm action={replaceLink} submit="Replace link" quiet confirm={`Stop the current ${t.name} link and make a new one?`}><input type="hidden" name="teamId" value={t.id} /><input type="hidden" name="competitionId" value={c.id} /></ActionForm>
                          </details>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
            {!sessions.length && <p className="empty">None of your teams is in a tournament yet. Cards appear here once staff enter them in one.</p>}
          </section>
        </div>
        <div>
          <section>
            <h2>Not called up yet</h2>
            {teams.map((t) => {
              const here = waiting.filter((p) => p.teamId === t.id);
              if (!here.length) return null;
              const twins = here.flatMap((p) => players.filter((q) => q.id !== p.id && (q.approved || !q.signedUp) && plain(q.name) === plain(p.name)).slice(0, 1).map((q) => ({ p, q })));
              return (
                <div key={t.id} className="session">
                  <h3>{t.name}</h3>
                  {twins.map(({ p, q }) => (
                    <div key={p.id} className="notes">
                      {q.signedUp
                        ? <p><b>{p.name}</b> has two accounts. {accountCode(q.id)} was called up or approved, and {accountCode(p.id)} wasn’t. If the wrong one was picked, move the page and its stats to {accountCode(p.id)}.</p>
                        : <p><b>{p.name}</b> signed up, and a coach already added a player with that name. If they’re the same person, join them so there’s one page.</p>}
                      <ActionForm action={samePlayer} submit={q.signedUp ? "Wrong account was picked" : "Same person"} quiet={q.signedUp} confirm={q.signedUp ? `Move ${p.name}’s page and stats to account ${accountCode(p.id)}? Account ${accountCode(q.id)} loses them.` : `Join the two ${p.name} entries into one?`}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="existing" value={q.id} /></ActionForm>
                    </div>
                  ))}
                  <ActionForm key={here.map((p) => p.id).join()} action={approvePlayers} submit="Approve ticked" className="stack">
                    {facultyId}
                    <fieldset>
                      <legend className="sr">{t.name} players</legend>
                      {here.map((p) => <label key={p.id} className="check"><input type="checkbox" name="playerId" value={p.id} defaultChecked={!twins.some((x) => x.p.id === p.id)} /><span><b>{p.name}</b><small>{details(p)}</small></span></label>)}
                    </fieldset>
                  </ActionForm>
                  <details className="fold">
                    <summary>Decline someone</summary>
                    <ul className="list">{here.map((p) => <li key={p.id} className="event"><b>{p.name}</b><ActionForm action={declinePlayer} submit="Decline" quiet confirm={`Decline ${p.name}? They can correct their details and ask again.`}><input type="hidden" name="id" value={p.id} /></ActionForm></li>)}</ul>
                  </details>
                </div>
              );
            })}
            {!waiting.length && <p className="empty">Nobody is waiting.</p>}
            <p className="muted">A player is verified when a coach calls them up. You only need to approve someone here if no coach has.</p>
            <ShareLink path="/join" message={`${faculty.name} players, register on UBfut:`} label="Share sign-up link" />
          </section>
          <section>
            <h2>Verified players</h2>
            {teams.map((t) => {
              const here = players.filter((p) => p.approved && p.teamId === t.id);
              return here.length > 0 && (
                <details key={t.id} className="fold">
                  <summary>{t.name} <span className="muted">{here.length}</span></summary>
                  <ul className="list more">{here.map((p) => <li key={p.id}><Link href={`/admin/squads/${id}/player/${p.id}`}><b>{p.name}</b><small>{details(p)}</small></Link></li>)}</ul>
                </details>
              );
            })}
            {!players.some((p) => p.approved) && <p className="empty">No verified players yet.</p>}
          </section>
        </div>
      </div>
      {!staff.facultyId && <p className="back"><Link href="/admin/squads">All faculties</Link></p>}
    </>
  );
}
