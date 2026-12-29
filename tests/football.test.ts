import { describe, expect, it } from "vitest";
import { champion, clock, currentSession, form, hasMatches, runOf, score, sessionsOf, standings, topScorers } from "../lib/football";
import { dayKey, dayLabel, isDay, matchDays, shiftDay, type Show } from "../lib/days";
import { phoneNumber, slots } from "../lib/slots";
import { sampleLeague } from "../lib/sample";
import { defaultTeams } from "../lib/faculties";
import { FORMATIONS, onPitch, place } from "../lib/lineups";
import type { League, Match, MatchEvent } from "../lib/types";

const match = (over: Partial<Match> = {}): Match => ({
  id: "m", competitionId: "l", round: "Round 1", homeTeamId: "a", awayTeamId: "b", kickoff: "2027-01-01T15:00:00.000Z",
  venue: "", status: "finished", periodStartedAt: null, homePens: null, awayPens: null, ...over,
});
let id = 0;
const event = (teamId: string, kind: MatchEvent["kind"] = "goal", matchId = "m"): MatchEvent => ({ id: String(id++), matchId, teamId, playerId: `${teamId}1`, minute: 10, kind });
const league = (matches: Match[], events: MatchEvent[]): League => ({
  tournaments: [{ id: "t", name: "T", played: "", openTo: "", perFaculty: false, squadSize: null, about: "" }],
  competitions: [{ id: "l", tournamentId: "t", facultyId: null, name: "L", format: "league", season: "", halfMinutes: 45, teamIds: ["a", "b", "c"] }],
  teams: ["a", "b", "c"].map((t) => ({ id: t, name: t, code: t, color: "#000000", facultyId: null })),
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

describe("faculties", () => {
  const teams = defaultTeams();
  it("lists every department under a real faculty, with no clashes", () => {
    const faculties = new Set<string | null>(teams.filter((t) => !t.facultyId).map((t) => t.id));
    for (const t of teams) if (t.facultyId) expect(faculties).toContain(t.facultyId);
    for (const key of ["id", "name", "code"] as const) {
      const seen = teams.map((t) => (key === "id" ? t.id : `${t.facultyId}/${t[key]}`));
      expect(seen.filter((x, i) => seen.indexOf(x) !== i)).toEqual([]);
    }
    for (const t of teams) expect(t.code).toMatch(/^[A-Z0-9]{2,4}$/);
  });
  it("keeps one faculty's sessions apart from another's", () => {
    const base = league([], []).competitions[0];
    const l = { ...league([], []), competitions: [{ ...base, id: "e", facultyId: "a" }, { ...base, id: "w", facultyId: "b" }] };
    expect(sessionsOf("t", l, "a").map((c) => c.id)).toEqual(["e"]);
    expect(sessionsOf("t", l)).toHaveLength(2);
  });
});

describe("hasMatches", () => {
  it("is true only for a match live or still to play", () => {
    expect(hasMatches(league([], []))).toBe(false);
    expect(hasMatches(league([match(), match({ id: "p", status: "postponed" })], []))).toBe(false);
    expect(hasMatches(league([match(), match({ id: "n", status: "scheduled" })], []))).toBe(true);
    expect(hasMatches(league([match({ status: "half_time" })], []))).toBe(true);
  });
});

describe("days", () => {
  const today = "2027-01-01";
  const on = (id: string, kickoff: string, status: Match["status"] = "scheduled") => match({ id, kickoff, status });
  it("uses the day in Benin City, and rejects dates that don't exist", () => {
    expect(dayKey("2027-01-01T23:30:00Z")).toBe("2027-01-02");
    expect(shiftDay("2027-02-28", 1)).toBe("2027-03-01");
    expect(["2027-02-30", "2027-13-01", "x", undefined].map(isDay)).toEqual([false, false, false, false]);
    expect(isDay(today)).toBe(true);
    expect([-1, 0, 1].map((n) => dayLabel(shiftDay(today, n), today))).toEqual(["Yesterday", "Today", "Tomorrow"]);
    expect(dayLabel("2027-01-03", today)).toMatch(/^Sun,? 3 Jan$/);
  });
  it("puts live matches under today and past postponed ones last", () => {
    const l = league([on("p", "2026-12-20T15:00:00Z", "postponed"), on("y", "2026-12-31T15:00:00Z", "first_half"), on("n", "2027-01-09T15:00:00Z"), on("f", "2026-12-30T15:00:00Z", "finished"), on("g", "2026-12-31T15:00:00Z", "finished")], []);
    const ids = (show: Show, only = {}) => matchDays(l, today, show, only).map(([d, list]) => [d, ...list.map((m) => m.id)].join(" "));
    expect(ids("upcoming")).toEqual(["2027-01-01 y", "2027-01-09 n", "2026-12-20 p"]);
    expect(ids("live")).toEqual(["2027-01-01 y"]);
    expect(ids("completed")).toEqual(["2026-12-31 g", "2026-12-30 f"]);
    expect(ids("upcoming", { day: "2027-01-09" })).toEqual(["2027-01-09 n"]);
    expect(ids("upcoming", { tournamentId: "other" })).toEqual([]);
  });
});

describe("pitch slots", () => {
  const pitch = { opens: 7, closes: 19, price: 5000 };
  const free = (day: string, taken: number[], matches: Match[], now = "2027-01-01T09:30:00Z") => slots(pitch, day, taken, league(matches, []), new Date(now)).filter((s) => s.state === "free").map((s) => s.hour);
  it("drops hours that are booked, past, or needed for a match there", () => {
    expect(free("2027-01-02", [], [])).toHaveLength(12);
    expect(free("2027-01-02", [7, 8], [])[0]).toBe(9);
    expect(slots(pitch, "2027-01-02", [7], league([], []), new Date("2027-01-01T09:30:00Z"))[0]).toEqual({ hour: 7, state: "booked" });
    expect(free("2026-12-31", [], [])).toEqual([]);
    // 9:30 UTC is 10:30 in Benin City.
    expect(free("2027-01-01", [], [])[0]).toBe(11);
    const at = (status: Match["status"]) => match({ kickoff: "2027-01-02T14:30:00Z", status });
    expect(free("2027-01-02", [], [at("scheduled")])).toEqual([7, 8, 9, 10, 11, 12, 13, 14, 18]);
    expect(free("2027-01-02", [], [at("postponed")])).toHaveLength(12);
  });
  it("accepts Nigerian phone numbers however they are typed", () => {
    expect(["0803 123 4567", "+234 803 123 4567", "2348031234567"].map(phoneNumber)).toEqual(Array(3).fill("08031234567"));
    expect(["", "12345", "0803123456", "abc"].map(phoneNumber)).toEqual([null, null, null, null]);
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
    const pairs = s.matches.filter((m) => m.competitionId === "engineering-deans-cup-2026-27").map((m) => [m.homeTeamId, m.awayTeamId].sort().join());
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
  it("fields only 200 level players in the Sophomore Cup", () => {
    const level = new Map(s.players.map((p) => [p.id, p.level]));
    const ids = new Set(s.matches.filter((m) => m.competitionId === "sophomore-cup-2026-27").map((m) => m.id));
    const used = [...s.lineups.filter((l) => ids.has(l.matchId)).flatMap((l) => [...l.starters, ...l.bench]), ...s.events.filter((e) => ids.has(e.matchId)).map((e) => e.playerId)];
    expect(new Set(used.map((id) => level.get(id!)))).toEqual(new Set([200]));
  });
  it("gives every player a distinct name", () => {
    expect(new Set(s.players.map((p) => p.name)).size).toBe(s.players.length);
  });
});
