import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { usingSampleData } from "./data";
import { contextOf, isLive, score, teamOf } from "./football";
import { formatDay, formatTime } from "./format";
import type { League, Match, Team } from "./types";

// The pictures shown when a link to the site is shared. They can't use the stylesheet,
// so these repeat the dark theme's colours.
export const SHARE_SIZE = { width: 1200, height: 630 };
const INK = "#f5f5f5";
const MUTED = "#a6a6a6";
const SURFACE = "#1b1b1b";
const RAISED = "#2a2a2a";
const LINE = "#333333";
const LIVE = "#ff6a5c";

const NAME = "sofia-sans-extra-condensed";
// Letters outside these, such as the dotted ones in Edo names, are fetched by next/og.
const fonts = Promise.all(["latin", "latin-ext"].map(async (set) => ({ name: set, data: await readFile(join(process.cwd(), `assets/${NAME}-${set}-800-normal.ttf`)), weight: 800 as const, style: "normal" as const })));

/** The frame for every picture, with a centre circle behind the score of a match. */
async function picture(children: React.ReactNode, circle = false) {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", overflow: "hidden", background: "#000000", color: INK, fontFamily: "latin, latin-ext" }}>
        {circle && <div style={{ position: "absolute", left: 420, top: 75, width: 360, height: 360, borderRadius: 180, border: `4px solid ${SURFACE}` }} />}
        {children}
      </div>
    ),
    // Scores change, so nothing between us and the reader should hold on to this for long.
    { ...SHARE_SIZE, fonts: await fonts, headers: { "Cache-Control": "public, max-age=60, s-maxage=60" } },
  );
}

function Brand({ size }: { size: number }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: size * 0.3 }}>
      <svg width={size} height={size} viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#4a1580" /><path d="M10 32h44" stroke="#c29bff" strokeWidth="3" /><circle cx="19" cy="32" r="7" fill="#c29bff" /><circle cx="45" cy="32" r="7" fill="#c29bff" /><circle cx="32" cy="32" r="10" fill="#ffffff" /></svg>
      <div style={{ display: "flex", fontSize: size }}>UBfut</div>
    </div>
  );
}

function TeamBadge({ team, size }: { team: Team; size: number }) {
  return <div style={{ display: "flex", flexShrink: 0, alignItems: "center", justifyContent: "center", width: size, height: size, borderRadius: size / 2, border: "2px solid #ffffff59", background: team.color, color: "#ffffff", fontSize: size * 0.4 }}>{team.code}</div>;
}

/** No minute for live matches: apps keep these pictures, and it would soon be wrong. */
function state(match: Match) {
  if (isLive(match)) return "Live";
  if (match.status === "finished") return "Full time";
  if (match.status === "postponed") return "Postponed";
  if (match.status === "void") return "Void";
  return `${formatDay(match.kickoff)}, ${formatTime(match.kickoff)}`;
}
const played = (m: Match) => isLive(m) || m.status === "finished" || m.status === "void";

function State({ match, size }: { match: Match; size: number }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: size * 0.4, fontSize: size, color: isLive(match) ? LIVE : INK }}>
      {isLive(match) && <div style={{ width: size * 0.5, height: size * 0.5, borderRadius: size, background: LIVE }} />}
      {state(match)}
    </div>
  );
}

const Sample = () => <div style={{ display: "flex", fontSize: 28, color: MUTED }}>Sample season, made-up results</div>;

/** One match: its teams and its score, or when it is. */
export function matchPicture(league: League, match: Match) {
  const s = score(match, league.events);
  const pens = match.homePens !== null && match.awayPens !== null ? `${match.homePens}–${match.awayPens} on penalties` : null;
  const side = (id: string) => {
    const team = teamOf(league, id);
    const size = team.name.length > 24 ? 44 : team.name.length > 14 ? 52 : 64;
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 28, width: 340 }}>
        <TeamBadge team={team} size={170} />
        <div style={{ display: "flex", justifyContent: "center", textAlign: "center", fontSize: size, lineHeight: 1, height: 116 }}>{team.name}</div>
      </div>
    );
  };
  return picture(
    <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: "100%", height: "100%", padding: "44px 56px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", fontSize: 40, color: MUTED }}>{contextOf(league, match)}</div>
        <State match={match} size={44} />
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        {side(match.homeTeamId)}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", paddingTop: played(match) ? 0 : 38 }}>
          <div style={{ display: "flex", fontSize: played(match) ? 200 : 100, lineHeight: 0.85, color: played(match) ? INK : MUTED }}>
            {played(match) ? `${s.home}–${s.away}` : "v"}
          </div>
          {pens && <div style={{ display: "flex", marginTop: 18, fontSize: 32, color: MUTED }}>{pens}</div>}
        </div>
        {side(match.awayTeamId)}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <Brand size={52} />
        {usingSampleData() ? <Sample /> : <div style={{ display: "flex", fontSize: 34, color: MUTED }}>University of Benin</div>}
      </div>
    </div>,
    true,
  );
}

/** The matches worth showing: live ones, then the latest results, then what's next. */
export function headline(league: League, count: number) {
  const byTime = [...league.matches].sort((a, b) => a.kickoff.localeCompare(b.kickoff));
  return [...byTime.filter(isLive), ...byTime.filter((m) => m.status === "finished").reverse(), ...byTime.filter((m) => m.status === "scheduled")].slice(0, count);
}

/** The site itself: its name, beside a phone showing the latest scores. */
export function sitePicture(league: League) {
  const matches = headline(league, 3);
  const row = (match: Match, id: string, goals: number) => {
    const team = teamOf(league, id);
    return (
      <div key={id} style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 32 }}>
        <TeamBadge team={team} size={42} />
        <div style={{ display: "flex", flex: 1, whiteSpace: "nowrap" }}>{team.name.length > 24 ? `${team.name.slice(0, 22).trimEnd()}…` : team.name}</div>
        {played(match) && <div style={{ display: "flex", fontSize: 40 }}>{goals}</div>}
      </div>
    );
  };
  return picture(
    <div style={{ display: "flex", width: "100%", height: "100%", padding: "0 64px", justifyContent: "space-between" }}>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: 26, width: 540 }}>
        <Brand size={128} />
        <div style={{ display: "flex", fontSize: 60, lineHeight: 1.02 }}>University of Benin football</div>
        <div style={{ display: "flex", fontSize: 38, color: MUTED }}>Live scores, fixtures, tables and players</div>
        {usingSampleData() && <Sample />}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 14, width: 450, height: 640, marginTop: 48, padding: "30px 22px", borderRadius: 52, border: `10px solid ${RAISED}`, background: "#000000" }}>
        <div style={{ display: "flex", flexShrink: 0, fontSize: 46 }}>Matches</div>
        {matches.map((m) => {
          const s = score(m, league.events);
          return (
            <div key={m.id} style={{ display: "flex", flexDirection: "column", flexShrink: 0, gap: 10, padding: "14px 18px", borderRadius: 22, background: SURFACE, border: `1px solid ${LINE}` }}>
              <State match={m} size={26} />
              {row(m, m.homeTeamId, s.home)}
              {row(m, m.awayTeamId, s.away)}
            </div>
          );
        })}
        {!matches.length && <div style={{ display: "flex", fontSize: 34, color: MUTED }}>The season starts here</div>}
      </div>
    </div>,
  );
}

/** One line for the text under the picture, such as "Law 2–1 Arts, full time". */
export function caption(league: League, match: Match) {
  const [home, away] = [teamOf(league, match.homeTeamId).name, teamOf(league, match.awayTeamId).name];
  const s = score(match, league.events);
  const now = isLive(match) ? "live now" : state(match);
  return `${played(match) ? `${home} ${s.home}–${s.away} ${away}` : `${home} v ${away}`}, ${played(match) ? now.toLowerCase() : now}. ${contextOf(league, match)}.`;
}
