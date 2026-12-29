import type { Metadata } from "next";
import Link from "next/link";
import { LiveRefresh } from "@/components/live-refresh";
import { Badge, MatchState, teamOf } from "@/components/match";
import { Stadium } from "@/components/stadium";
import { stageOf } from "@/lib/best-xi";
import { getLeague } from "@/lib/data";
import { getElections } from "@/lib/elections";
import { byKickoff, contextOf, isLive, score } from "@/lib/football";
import { formatDay } from "@/lib/format";
import type { League, Match } from "@/lib/types";

export const metadata: Metadata = { title: "News" };

const LIVE_SHOWN = 3;

export default async function News() {
  const [league, elections] = await Promise.all([getLeague(), getElections()]);
  const voting = elections.find((e) => stageOf(e, new Date()) === "voting");
  const [lead, ...rest] = league.news;
  const live = league.matches.filter(isLive).sort(byKickoff);
  const next = league.matches.filter((m) => m.status === "scheduled").sort(byKickoff).slice(0, 1);
  const shown = live.length ? live.slice(0, LIVE_SHOWN) : next;
  return (
    <div className="narrow">
      <LiveRefresh />
      <h1>News</h1>
      <div className="hero">
        <Stadium />
        {lead ? (
          <Link href={`/news/${lead.id}`} className="panel lead">
            <small>{formatDay(lead.publishedAt)}</small>
            <h2>{lead.title}</h2>
            <p>{lead.body.split(/\n\s*\n/)[0]}</p>
          </Link>
        ) : <p className="panel lead">No news yet.</p>}
      </div>
      {shown.length > 0 && (
        <section className="panel">
          <div className="panel-top"><h2>{live.length > 1 ? "Live matches" : live.length ? "Live match" : "Next match"}</h2><Link href={live.length ? "/matches?show=live" : "/matches"}>All matches</Link></div>
          <ul>{shown.map((m) => <NowPlaying key={m.id} match={m} league={league} />)}</ul>
        </section>
      )}
      {voting && (
        <section>
          <Link href="/best-xi" className="panel vote"><span><b>Vote for the Best XI of {voting.season}</b><small>Closes {formatDay(voting.closesAt!)}</small></span><span className="vote-go">Vote</span></Link>
        </section>
      )}
      {rest.length > 0 && (
        <section>
          <h2>More news</h2>
          <ul className="stories">
            {rest.map((n) => <li key={n.id}><Link href={`/news/${n.id}`} className="panel"><h3>{n.title}</h3><p>{n.body.split(/\n\s*\n/)[0]}</p><small>{formatDay(n.publishedAt)}</small></Link></li>)}
          </ul>
        </section>
      )}
    </div>
  );
}

function NowPlaying({ match, league }: { match: Match; league: League }) {
  const s = score(match, league.events);
  const live = isLive(match);
  return (
    <li>
      <Link href={`/matches/${match.id}`} className="now">
        <span className="now-top"><small>{contextOf(league, match)}</small><span>{!live && `${formatDay(match.kickoff)}, `}<MatchState match={match} /></span></span>
        {([[match.homeTeamId, s.home], [match.awayTeamId, s.away]] as const).map(([id, goals]) => (
          <span key={id} className="side"><Badge team={teamOf(league, id)} /> <span>{teamOf(league, id).name}</span> {live && <b>{goals}</b>}</span>
        ))}
      </Link>
    </li>
  );
}
