import { describe, expect, it } from "vitest";
import { champion, clock, currentSession, form, runOf, score, standings, topScorers } from "../lib/football";
import { sampleLeague } from "../lib/sample";
import { FORMATIONS, onPitch, place } from "../lib/lineups";
import type { League, Match, MatchEvent } from "../lib/types";

const match = (over: Partial<Match> = {}): Match => ({
  id: "m", competitionId: "l", round: "Round 1", homeTeamId: "a", awayTeamId: "b", kickoff: "2027-01-01T15:00:00.000Z",
  venue: "", status: "finished", periodStartedAt: null, homePens: null, awayPens: null, ...over,
});
let id = 0;
const event = (teamId: string, kind: MatchEvent["kind"] = "goal", matchId = "m"): MatchEvent => ({ id: String(id++), matchId, teamId, playerId: `${teamId}1`, minute: 10, kind });
const league = (matches: Match[], events: MatchEvent[]): League => ({
  tournaments: [{ id: "t", name: "T", played: "", openTo: "", squadSize: null, about: "" }],
  competitions: [{ id: "l", tournamentId: "t", name: "L", format: "league", season: "", halfMinutes: 45, teamIds: ["a", "b", "c"] }],
  teams: ["a", "b", "c"].map((t) => ({ id: t, name: t, code: t, color: "#000000" })),
  players: ["a", "b"].map((t) => ({ id: `${t}1`, teamId: t, name: t, shirtNumber: 9, position: "FW", level: 100 })),
  matches, events, lineups: [], substitutions: [], news: [],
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

describe("champion", () => {
  const cup = { ...league([], []).competitions[0], format: "knockout" as const };
  it("waits until every match is finished", () => {
    const l = league([match(), match({ id: "n", status: "scheduled" })], [event("a")]);
    expect(champion(l.competitions[0], l)).toBeNull();
    expect(champion(l.competitions[0], league([], []))).toBeNull();
    expect(champion(l.competitions[0], league([match()], [event("a")]))).toBe("a");
  });
  it("needs a final to decide a cup, and counts the shoot-out", () => {
    expect(champion(cup, league([match({ round: "Semi-final" })], [event("a")]))).toBeNull();
    expect(champion(cup, league([match({ round: "Final" })], [event("b")]))).toBe("b");
    expect(champion(cup, league([match({ round: "Final", homePens: 3, awayPens: 4 })], []))).toBe("b");
    expect(champion(cup, league([match({ round: "Final" })], []))).toBeNull();
  });
});

describe("currentSession", () => {
  const base = league([], []).competitions[0];
  const sessions = [{ ...base, id: "new", season: "2027/28" }, { ...base, id: "old", season: "2025/26" }];
  const with_ = (...m: Match[]) => ({ ...league(m, [event("a", "goal", "o")]), competitions: sessions });
  const old = match({ id: "o", competitionId: "old" });
  it("shows the last winners until the next session has fixtures", () => {
    expect(currentSession("t", with_(old))?.id).toBe("old");
    expect(currentSession("t", with_(old, match({ id: "x", competitionId: "new", status: "scheduled" })))?.id).toBe("new");
    expect(currentSession("t", with_())?.id).toBe("new");
    expect(currentSession("other", with_(old))).toBeUndefined();
  });
});

describe("lineups", () => {
  const ids = Array.from({ length: 11 }, (_, i) => `p${i + 1}`);
  const lineup = { matchId: "m", teamId: "a", formation: "4-2-3-1", starters: ids as (string | null)[], bench: ["b1", "b2"] };
  const sub = { id: "s", matchId: "m", teamId: "a", offId: "p9", onId: "b1", minute: 60 };
  it("only offers formations with ten outfield players", () => {
    for (const f of FORMATIONS) expect(f.split("-").reduce((n, x) => n + Number(x), 0)).toBe(10);
  });
  it("mirrors the two halves, so each right-back is on their own right", () => {
    const [home, away] = [place(lineup, "home"), place(lineup, "away")];
    expect(home[0]).toMatchObject({ playerId: "p1", x: 50 });
    expect(home[1].x).toBeLessThan(50);
    expect(away[1].x).toBeGreaterThan(50);
    expect(Math.max(...home.map((p) => p.y))).toBeLessThan(50);
    expect(Math.min(...away.map((p) => p.y))).toBeGreaterThan(50);
    expect(home.at(-1)!.y).toBeGreaterThan(home[1].y);
  });
  it("leaves empty slots off the pitch without moving anyone else", () => {
    const short = { ...lineup, starters: ids.map((id, i) => (i === 1 ? null : id)) };
    expect(place(short, "home")).toEqual(place(lineup, "home").filter((p) => p.playerId !== "p2"));
  });
  it("tracks who is on the pitch through substitutions and red cards", () => {
    const red = { ...event("a", "red"), playerId: "p4" };
    const on = onPitch(lineup, [sub, { ...sub, matchId: "other", offId: "p1", onId: "b2" }], [red]);
    expect(on).toContain("b1");
    expect(on).not.toContain("p9");
    expect(on).not.toContain("p4");
    expect(on).toHaveLength(10);
  });
});

describe("sample season", () => {
  const s = sampleLeague(new Date("2027-01-01T22:30:00Z"));
  it("is a valid round robin with consistent references", () => {
    const pairs = s.matches.filter((m) => m.competitionId === "deans-cup-2026-27").map((m) => [m.homeTeamId, m.awayTeamId].sort().join());
    expect(new Set(pairs).size).toBe(28);
    const players = new Map(s.players.map((p) => [p.id, p.teamId]));
    for (const e of s.events) expect(players.get(e.playerId!)).toBe(e.teamId);
  });
  it("only credits events to players who started, and has valid substitutions", () => {
    for (const e of s.events) {
      const l = s.lineups.find((x) => x.matchId === e.matchId && x.teamId === e.teamId)!;
      expect(l.starters).toContain(e.playerId);
      const off = s.substitutions.find((x) => x.matchId === e.matchId && x.offId === e.playerId);
      if (off) expect(e.minute).toBeLessThanOrEqual(off.minute);
    }
  });
  it("has a decided VC Cup from last session and none under way", () => {
    const vc = currentSession("vc-cup", s)!;
    const winner = champion(vc, s)!;
    expect(vc.season).toBe("2025/26");
    expect(runOf(winner, vc.id, s).map((m) => m.round)).toEqual(["Quarter-final", "Semi-final", "Final"]);
  });
  it("gives every player a distinct name", () => {
    expect(new Set(s.players.map((p) => p.name)).size).toBe(s.players.length);
  });
});
