import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requestPostponement } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Lineups, MatchStats } from "@/components/lineups";
import { LiveRefresh } from "@/components/live-refresh";
import { Moves } from "@/components/moves";
import { Badge, eventText, nameOf, Scoreboard, teamOf } from "@/components/match";
import { Remind } from "@/components/remind";
import { TimeOptions } from "@/components/time-options";
import { getPitch } from "@/lib/bookings";
import { getLeague } from "@/lib/data";
import { dayKey } from "@/lib/days";
import { knownDevice } from "@/lib/device";
import { isLive, titleOf } from "@/lib/football";
import { facultiesIn } from "@/lib/notices";
import { followedBy, pushKey } from "@/lib/push";
import { caption } from "@/lib/share";
import { DEFAULT_HOURS, freeTimes } from "@/lib/schedule";
import type { League, Match } from "@/lib/types";

export async function generateMetadata({ params }: PageProps<"/matches/[id]">): Promise<Metadata> {
  const [league, { id }] = await Promise.all([getLeague(), params]);
  const m = league.matches.find((x) => x.id === id);
  return m ? { title: titleOf(league, m), description: caption(league, m) } : { title: "Match not found" };
}

const LABEL = { goal: "Goal", penalty: "Goal", own_goal: "Goal", yellow: "Yellow card", red: "Red card" };
const TABS = [["summary", "Summary"], ["lineups", "Lineups"], ["stats", "Stats"]] as const;

export default async function MatchPage({ params, searchParams }: PageProps<"/matches/[id]">) {
  const [league, { id }, query] = await Promise.all([getLeague(), params, searchParams]);
  const match = league.matches.find((m) => m.id === id);
  if (!match) notFound();
  const started = match.status !== "scheduled" && match.status !== "postponed";
  const tab = TABS.find(([key]) => key === query.tab)?.[0] ?? (started || !match.competitionId ? "summary" : "lineups");
  return (
    <>
      {(isLive(match) || !started) && <LiveRefresh />}
      <Scoreboard match={match} league={league} />
      <Moves match={match} league={league} />
      {(match.status === "scheduled" || match.status === "postponed") && <RemindMe match={match} league={league} />}
      <nav className="tabs" aria-label="Match">
        {TABS.filter(([key]) => key !== "lineups" || match.competitionId).map(([key, label]) => <Link key={key} href={`/matches/${id}?tab=${key}`} scroll={false} aria-current={key === tab ? "true" : undefined}>{label}</Link>)}
      </nav>
      {tab === "lineups" ? <Lineups match={match} league={league} />
        : !started ? <p className="empty">This fills in once the match kicks off.</p>
        : tab === "stats" ? <MatchStats match={match} league={league} />
        : <Summary id={id} league={league} />}
      {match.status === "scheduled" && <AskToPostpone match={match} league={league} />}
    </>
  );
}

async function RemindMe({ match, league }: { match: Match; league: League }) {
  const followed = await followedBy(await knownDevice());
  const faculty = facultiesIn(league, match).find((id) => followed.faculties.includes(id));
  // Following already covers it.
  if (faculty) return <p className="muted">You follow {teamOf(league, faculty).name}, so you’ll be reminded. <Link href="/reminders">Reminders</Link></p>;
  return <Remind pushKey={pushKey()} kind="match" id={match.id} name={titleOf(league, match)} on={followed.matches.includes(match.id)} />;
}

async function AskToPostpone({ match, league }: { match: Match; league: League }) {
  const now = new Date();
  // The first times on offer are later the same day, then the days after.
  const times = freeTimes(league.matches, (await getPitch()) ?? DEFAULT_HOURS, match, new Date(Date.parse(match.kickoff) + 1), 7, match.id, now);
  if (match.kickoff <= now.toISOString() || !times.length) return null;
  return (
    <details className="ask">
      <summary>Ask to postpone this match</summary>
      <ActionForm action={requestPostponement} submit="Send request" className="stack">
        <input type="hidden" name="matchId" value={match.id} />
        <label>Your team<select name="teamId" required defaultValue=""><option value="" disabled>Choose</option>{[match.homeTeamId, match.awayTeamId].map((t) => <option key={t} value={t}>{teamOf(league, t).name}</option>)}</select></label>
        <label>Reason<textarea name="reason" required maxLength={300} rows={3} /></label>
        <label>Time you’d prefer<select name="when" required><TimeOptions times={times} today={dayKey(now)} /></select></label>
        <label>Your name<input name="name" required maxLength={80} autoComplete="name" /></label>
        <label>Phone number<input name="phone" type="tel" required maxLength={20} autoComplete="tel" placeholder="0803 123 4567" /></label>
        <label className="trap" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
        <p className="muted">Only staff can approve this. They see your name and number; other people don’t.</p>
      </ActionForm>
    </details>
  );
}

function Summary({ id, league }: { id: string; league: League }) {
  const items = [
    ...league.events.filter((e) => e.matchId === id).map((e) => ({ ...e, title: LABEL[e.kind], text: eventText(e, league) })),
    ...league.substitutions.filter((s) => s.matchId === id).map((s) => ({ ...s, title: "Substitution", text: `${nameOf(s.onId, league)} on for ${nameOf(s.offId, league)}` })),
  ].sort((a, b) => b.minute - a.minute);
  if (!items.length) return <p className="empty">Nothing to report yet.</p>;
  return (
    <ul className="list">
      {items.map((e) => (
        <li key={e.id} className="event">
          <b className="event-min">{e.minute}&#39;</b>
          <Badge team={teamOf(league, e.teamId)} />
          <span><b>{e.title}</b><small>{e.text}, {teamOf(league, e.teamId).name}</small></span>
        </li>
      ))}
    </ul>
  );
}
