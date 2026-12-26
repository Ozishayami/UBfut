import { describe, expect, it } from "vitest";
import { clock, form, score, standings, topScorers } from "../lib/football";
import { sampleLeague } from "../lib/sample";
import type { League, Match, MatchEvent } from "../lib/types";

const match = (over: Partial<Match> = {}): Match => ({
  id: "m", competitionId: "l", round: "Round 1", homeTeamId: "a", awayTeamId: "b", kickoff: "2027-01-01T15:00:00.000Z",
  venue: "", status: "finished", periodStartedAt: null, homePens: null, awayPens: null, ...over,
});
let id = 0;
const event = (teamId: string, kind: MatchEvent["kind"] = "goal", matchId = "m"): MatchEvent => ({ id: String(id++), matchId, teamId, playerId: `${teamId}1`, minute: 10, kind });
const league = (matches: Match[], events: MatchEvent[]): League => ({
  competitions: [{ id: "l", name: "L", format: "league", season: "", halfMinutes: 45, teamIds: ["a", "b", "c"] }],
  teams: ["a", "b", "c"].map((t) => ({ id: t, name: t, code: t, color: "#000000" })),
  players: ["a", "b"].map((t) => ({ id: `${t}1`, teamId: t, name: t, shirtNumber: 9, position: "FW", level: 100 })),
  matches, events, news: [],
});

describe("score", () => {
  it("credits own goals to the opponent and ignores cards", () => {
    expect(score(match(), [event("a"), event("a", "own_goal"), event("b", "penalty"), event("a", "red")])).toEqual({ home: 1, away: 2 });
  });
});

describe("clock", () => {
  const start = "2027-01-01T15:00:00.000Z";
  const after = (min: number) => new Date(Date.parse(start) + min * 60_000);
  it("counts from the start of the current half", () => {
    expect(clock(match({ status: "first_half", periodStartedAt: start }), 45, after(0))?.label).toBe("1'");
    expect(clock(match({ status: "second_half", periodStartedAt: start }), 45, after(17))?.label).toBe("63'");
  });
  it("shows stoppage time, half-time and shorter halves", () => {
    expect(clock(match({ status: "first_half", periodStartedAt: start }), 45, after(46))?.label).toBe("45+2'");
    expect(clock(match({ status: "second_half", periodStartedAt: start }), 30, after(30))?.label).toBe("60+1'");
    expect(clock(match({ status: "half_time" }), 45, after(50))?.label).toBe("HT");
    expect(clock(match(), 45, after(50))).toBeNull();
  });
});

describe("standings", () => {
  it("counts finished matches only and ranks by points, then goal difference", () => {
    const l = league(
      [match(), match({ id: "n", homeTeamId: "b", awayTeamId: "c" }), match({ id: "live", status: "second_half", homeTeamId: "c", awayTeamId: "a" })],
      [event("a"), event("b", "goal", "n"), event("b", "goal", "n"), event("c", "goal", "live")],
    );
    expect(standings(l.competitions[0], l).map((r) => [r.teamId, r.played, r.points, r.gf - r.ga])).toEqual([["b", 2, 3, 1], ["a", 1, 3, 1], ["c", 1, 0, -2]]);
    expect(form("b", l)).toEqual(["L", "W"]);
  });
});

describe("topScorers", () => {
  it("excludes own goals", () => {
    const l = league([match()], [event("a"), event("a", "penalty"), event("b", "own_goal")]);
    expect(topScorers(l).map((s) => [s.player.id, s.goals])).toEqual([["a1", 2]]);
  });
});

describe("sample season", () => {
  const s = sampleLeague(new Date("2027-01-01T22:30:00Z"));
  it("is a valid round robin with consistent references", () => {
    const pairs = s.matches.filter((m) => m.competitionId === "faculty-league").map((m) => [m.homeTeamId, m.awayTeamId].sort().join());
    expect(new Set(pairs).size).toBe(28);
    const players = new Map(s.players.map((p) => [p.id, p.teamId]));
    for (const e of s.events) expect(players.get(e.playerId!)).toBe(e.teamId);
  });
  it("gives every player a distinct name", () => {
    expect(new Set(s.players.map((p) => p.name)).size).toBe(s.players.length);
  });
});
