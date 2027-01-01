import { describe, expect, it } from "vitest";
import { champion, clock, currentSession, form, hasMatches, runOf, score, sessionsOf, standings, topScorers } from "../lib/football";
import { dayKey, dayLabel, isDay, matchDays, shiftDay, type Show } from "../lib/days";
import { phoneNumber } from "../lib/slots";
import { clashWith, FRIENDLY, freeTimes, pitchMinutes, slots, TOURNAMENT } from "../lib/schedule";
import { NOMINEES, outcome, PER_SPOT, SPOTS, stageOf } from "../lib/best-xi";
import { sampleElections } from "../lib/sample-xi";
import { noticesAt, wants, type Follower } from "../lib/notices";
import { sampleLeague } from "../lib/sample";
import { defaultTeams } from "../lib/faculties";
import { FORMATIONS, onPitch, place } from "../lib/lineups";
import { canPlayFor, cardProblem, squadFor, statsOf, type CardPlayer } from "../lib/squads";
import type { League, Match, MatchEvent } from "../lib/types";

const match = (over: Partial<Match> = {}): Match => ({
  id: "m", competitionId: "l", round: "Round 1", homeTeamId: "a", awayTeamId: "b", kickoff: "2027-01-01T15:00:00.000Z",
  venue: "", status: "finished", periodStartedAt: null, homePens: null, awayPens: null, halfMinutes: 45, breakMinutes: 15, breakStartedAt: null, replayOf: null, ...over,
});
let id = 0;
const event = (teamId: string, kind: MatchEvent["kind"] = "goal", matchId = "m"): MatchEvent => ({ id: String(id++), matchId, teamId, playerId: `${teamId}1`, minute: 10, kind });
const league = (matches: Match[], events: MatchEvent[]): League => ({
  tournaments: [{ id: "t", name: "T", played: "", openTo: "", perFaculty: false, squadSize: null, level: null, about: "" }],
  competitions: [{ id: "l", tournamentId: "t", facultyId: null, name: "L", format: "league", season: "", halfMinutes: 45, breakMinutes: 15, teamIds: ["a", "b", "c"] }],
  teams: ["a", "b", "c"].map((t) => ({ id: t, name: t, code: t, color: "#000000", facultyId: null })),
  guests: [], moves: [], squads: [],
  players: ["a", "b"].map((t) => ({ id: `${t}1`, teamId: t, name: t, position: "FW", level: 100 })),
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
    expect(clock(match({ status: "first_half", periodStartedAt: start }), after(0))?.label).toBe("1'");
    expect(clock(match({ status: "second_half", periodStartedAt: start }), after(17))?.label).toBe("63'");
  });
  it("shows stoppage time, half-time and shorter halves", () => {
    expect(clock(match({ status: "first_half", periodStartedAt: start }), after(46))?.label).toBe("45+2'");
    expect(clock(match({ status: "second_half", periodStartedAt: start, halfMinutes: 30 }), after(30))?.label).toBe("60+1'");
    expect(clock(match({ status: "half_time" }), after(50))?.label).toBe("HT");
    expect(clock(match(), after(50))).toBeNull();
  });
});

describe("voided matches", () => {
  it("don't count towards the table, scorers or winners, but stay in the history", () => {
    const l = league([match({ status: "void" }), match({ id: "replay", replayOf: "m" })], [event("a"), event("b", "goal", "replay")]);
    expect(standings(l.competitions[0], l)[0]).toMatchObject({ teamId: "b", played: 1, points: 3 });
    expect(topScorers(l).map((s) => s.player.id)).toEqual(["b1"]);
    expect(champion(l.competitions[0], l)).toBe("b");
    expect(matchDays(l, "2027-01-02", "completed").flatMap(([, m]) => m)).toHaveLength(2);
    expect(matchDays(l, "2027-01-02", "upcoming")).toEqual([]);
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

describe("the one pitch", () => {
  const hours = { opens: 7, closes: 19 };
  const now = new Date("2027-01-01T09:30:00Z"); // 10:30 in Benin City
  const cup = (kickoff: string, over: Partial<Match> = {}) => match({ kickoff, status: "scheduled", ...over });
  const friendly = (kickoff: string, over: Partial<Match> = {}) => cup(kickoff, { competitionId: null, ...FRIENDLY, ...over });
  const show = (day: string, matches: Match[]) => slots(hours, day, matches, now).filter((s) => s.state !== "free").map((s) => `${s.hour} ${s.state}`);

  it("fits a friendly in one hour and gives a tournament match its full time", () => {
    expect(pitchMinutes(FRIENDLY)).toBe(60);
    expect(pitchMinutes(TOURNAMENT)).toBe(108);
    expect(show("2027-01-02", [friendly("2027-01-02T09:00:00Z")])).toEqual(["10 booked"]);
    expect(show("2027-01-02", [cup("2027-01-02T14:30:00Z")])).toEqual(["15 match", "16 match", "17 match"]);
    expect(show("2027-01-02", [cup("2027-01-02T14:00:00Z", { halfMinutes: 25, breakMinutes: 7 })])).toEqual(["15 match"]);
  });
  it("frees the time of voided and postponed matches, and drops hours that have gone", () => {
    expect(show("2027-01-02", [cup("2027-01-02T14:00:00Z", { status: "void" }), cup("2027-01-02T14:00:00Z", { status: "postponed" })])).toEqual([]);
    expect(slots(hours, "2027-01-01", [], now)[0].hour).toBe(11);
  });
  it("spots a clash from either side, but lets matches run back to back", () => {
    const m = [friendly("2027-01-02T15:00:00Z")];
    const at = (t: string, minutes: number, except?: string) => clashWith(m, Date.parse(t), minutes, except, now.getTime())?.id;
    expect(at("2027-01-02T14:00:00Z", 108)).toBe("m");
    expect(at("2027-01-02T14:00:00Z", 60)).toBeUndefined();
    expect(at("2027-01-02T16:00:00Z", 108)).toBeUndefined();
    expect(at("2027-01-02T15:30:00Z", 60, "m")).toBeUndefined();
  });
  it("keeps the pitch for a live match that overruns", () => {
    const late = [friendly("2027-01-01T08:00:00Z", { status: "second_half" })];
    expect(clashWith(late, Date.parse("2027-01-01T09:15:00Z"), 60, undefined, now.getTime())).toBeDefined();
  });
  it("offers only times that are free, still to come and end before closing", () => {
    const local = (iso: string) => dayKey(iso).slice(-2) + " " + new Date(Date.parse(iso) + 3_600_000).getUTCHours();
    const times = freeTimes([cup("2027-01-01T14:00:00Z")], hours, TOURNAMENT, now, 2, undefined, now).map(local);
    expect(times.slice(0, 5)).toEqual(["01 11", "01 12", "01 13", "01 17", "02 7"]);
    expect(times.at(-1)).toBe("02 17");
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
    for (const e of s.events.filter((x) => x.playerId)) expect(players.get(e.playerId!)).toBe(e.teamId);
  });
  it("only credits events to players who started, and has valid substitutions", () => {
    for (const e of s.events.filter((x) => x.playerId)) {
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
  it("never has two matches on the pitch at once", () => {
    for (const hour of ["03", "09", "15", "22"]) {
      const now = new Date(`2027-01-01T${hour}:30:00Z`);
      const { matches } = sampleLeague(now);
      for (const m of matches) expect(clashWith(matches, Date.parse(m.kickoff), pitchMinutes(m), m.id, now.getTime())?.id, `${m.id} at ${hour}`).toBeUndefined();
    }
  });
  it("gives every player a distinct name", () => {
    expect(new Set(s.players.map((p) => p.name)).size).toBe(s.players.length);
  });
});

describe("best XI", () => {
  const now = new Date("2027-01-01T12:00:00Z");
  const { elections: [open, past], votes } = sampleElections(now);
  it("nominates 33 different players, three to a place, each in their own position", () => {
    const position = new Map(sampleLeague(now).players.map((p) => [p.id, p.position]));
    for (const e of [open, past]) {
      expect(NOMINEES).toBe(33);
      expect(new Set(e.nominees.map((n) => n.playerId)).size).toBe(33);
      for (const s of SPOTS) {
        const here = e.nominees.filter((n) => n.slot === s.slot);
        expect(here).toHaveLength(PER_SPOT);
        for (const n of here) expect(position.get(n.playerId!)).toBe(s.plays);
      }
    }
  });
  it("closes at its closing time", () => {
    expect(stageOf({ ...open, opensAt: null, closesAt: null }, now)).toBe("nominating");
    expect(stageOf(open, now)).toBe("voting");
    expect(stageOf(open, new Date(open.closesAt!))).toBe("closed");
  });
  it("gives each place to the most votes, and leaves a tie until it is settled", () => {
    expect(outcome(past, votes).every((p) => p.winner?.id === p.ranked[0].id)).toBe(true);
    const [a, b, c] = past.nominees.filter((n) => n.slot === 1);
    const keeper = (e: typeof past, v: [string, number][]) => outcome(e, new Map(v))[0];
    const tied = keeper(past, [[a.id, 5], [b.id, 5], [c.id, 2]]);
    expect([tied.winner, tied.level.length]).toEqual([null, 2]);
    const pick = (id: string) => ({ ...past, nominees: past.nominees.map((n) => ({ ...n, picked: n.id === id })) });
    expect(keeper(pick(b.id), [[a.id, 5], [b.id, 5]]).winner?.id).toBe(b.id);
    expect(keeper(pick(c.id), [[a.id, 5], [b.id, 5], [c.id, 2]]).winner).toBeNull();
    expect(keeper(past, []).winner).toBeNull();
  });
});

describe("reminders", () => {
  const base = sampleLeague(new Date("2027-01-01T09:00:00Z"));
  const eng = base.teams.find((t) => t.facultyId === "engineering")!;
  const kickoff = "2027-01-05T15:00:00.000Z";
  const match = { ...base.matches.find((m) => m.status === "scheduled" && m.competitionId)!, id: "m", homeTeamId: eng.id, awayTeamId: "law", kickoff, replayOf: null };
  const league = { ...base, matches: [match], moves: [] };
  const early = "2027-01-01T00:00:00.000Z";
  const who = (f: Partial<Follower>): Follower => ({ device: "d", faculties: [], matches: [], ...f });
  const at = (iso: string, l = league) => noticesAt(l, new Date(iso)).map((n) => n.kind.split(" ")[0]);
  it("goes out the day before and in the last hour, and at no other time", () => {
    expect(at("2027-01-04T14:59:00Z")).toEqual([]);
    expect(at("2027-01-04T15:00:00Z")).toEqual(["day"]);
    expect(at("2027-01-05T10:00:00Z")).toEqual([]);
    expect(at("2027-01-05T14:00:00Z")).toEqual(["hour"]);
    expect(at("2027-01-05T15:00:00Z")).toEqual([]);
  });
  it("reaches followers of either faculty, through a department too, and nobody else", () => {
    const [hour] = noticesAt(league, new Date("2027-01-05T14:30:00Z"));
    const follows = (id: string) => wants(who({ faculties: [{ id, since: early }] }), hour, league);
    expect(["engineering", "law", "arts"].map(follows)).toEqual([true, true, false]);
    expect(wants(who({ matches: [{ id: "m", since: early }] }), hour, league)).toBe(true);
    expect(wants(who({}), hour, league)).toBe(false);
  });
  it("doesn't tell someone who has just asked that the match is tomorrow", () => {
    const [day] = noticesAt(league, new Date("2027-01-04T16:00:00Z"));
    const asked = (since: string) => wants(who({ matches: [{ id: "m", since }] }), day, league);
    expect([asked(early), asked("2027-01-04T15:30:00.000Z")]).toEqual([true, false]);
  });
  it("tells people about the latest move only, and carries a reminder over to a replay", () => {
    const move = (id: string, to: string | null) => ({ id, matchId: "m", kind: "postponed" as const, from: kickoff, to, reason: "", at: "2027-01-02T10:00:00.000Z" });
    const moved = { ...league, moves: [move("a", null), move("b", kickoff)] };
    expect(noticesAt(moved, new Date("2027-01-02T11:00:00Z")).map((n) => n.body)).toEqual(["Moved to Tue 5 Jan, 4:00 PM."]);
    const replay = { ...league, matches: [{ ...match, status: "void" as const }, { ...match, id: "r", replayOf: "m" }] };
    const [hour] = noticesAt(replay, new Date("2027-01-05T14:30:00Z"));
    expect([hour.match.id, wants(who({ matches: [{ id: "m", since: early }] }), hour, replay)]).toEqual(["r", true]);
  });
});

describe("players and squads", () => {
  const base = league([], []);
  const teams = [
    { id: "eng", name: "Engineering", code: "ENG", color: "#000000", facultyId: null },
    { id: "civ", name: "Civil", code: "CIV", color: "#000000", facultyId: "eng" },
    { id: "law", name: "Law", code: "LAW", color: "#000000", facultyId: null },
  ];
  const l = { ...base, teams };
  it("lets a player turn out for their department and its faculty only", () => {
    expect(canPlayFor({ teamId: "civ" }, "civ", l)).toBe(true);
    expect(canPlayFor({ teamId: "civ" }, "eng", l)).toBe(true);
    expect(canPlayFor({ teamId: "civ" }, "law", l)).toBe(false);
    expect(canPlayFor({ teamId: "eng" }, "civ", l)).toBe(false);
  });
  const squad = (over: Partial<CardPlayer> = {}): CardPlayer[] => Array.from({ length: 20 }, (_, i) => ({ name: `P${i + 1}`, teamId: "civ", level: 200, number: i + 1, slot: i < 11 ? i + 1 : null, ...(i === 3 ? over : {}) }));
  const check = (players: CardPlayer[], team = "eng", level: number | null = 200) => cardProblem(players, team, { squadSize: 20, level }, l);
  it("accepts a good card and names what is wrong with a bad one", () => {
    expect(check(squad())).toBeNull();
    expect(check([...squad(), { ...squad()[19], name: "Extra", number: 30 }])).toContain("up to 20");
    expect(check(squad({ number: 9 }))).toBe("P4 and P9 both have number 9.");
    expect(check(squad({ number: 0 }))).toContain("P4");
    expect(check(squad({ teamId: "law" }))).toContain("another department or faculty");
    expect(check(squad({ level: 300 }))).toContain("200 level only");
    expect(check(squad({ level: 300 }), "eng", null)).toBeNull();
    expect(check(squad({ slot: 5 }))).toContain("same place");
    expect(check(squad().slice(0, 6))).toContain("at least 7");
  });
  it("uses the approved squad, and everyone registered until there is one", () => {
    expect(squadFor(base, "l", "a").map((p) => [p.id, p.number])).toEqual([["a1", null]]);
    const named = { ...base, squads: [{ competitionId: "l", teamId: "a", playerId: "b1", shirtNumber: 4 }] };
    expect(squadFor(named, "l", "a").map((p) => [p.id, p.number])).toEqual([["b1", 4]]);
  });
  it("adds up one player's record across teams and tournaments, without voided or unplayed matches", () => {
    const player = (teamId: string, kind: MatchEvent["kind"], matchId: string): MatchEvent => ({ ...event(teamId, kind, matchId), playerId: "a1" });
    const lineup = (matchId: string, teamId: string, starts: boolean) => ({ matchId, teamId, formation: "4-4-2", starters: [starts ? "a1" : null], bench: starts ? [] : ["a1"] });
    const s = {
      ...league([match({ id: "1" }), match({ id: "2", competitionId: "vc" }), match({ id: "3", status: "void" }), match({ id: "4" }), match({ id: "5", status: "scheduled" }), match({ id: "6" })], [player("a", "goal", "1"), player("c", "penalty", "2"), player("a", "own_goal", "1"), player("a", "goal", "3")]),
      lineups: [lineup("1", "a", true), lineup("3", "a", true), lineup("4", "a", false), lineup("5", "a", true), lineup("6", "a", false)],
      substitutions: [{ id: "s", matchId: "6", teamId: "a", offId: null, onId: "a1", minute: 60 }],
    };
    s.competitions.push({ ...s.competitions[0], id: "vc", season: "2" });
    const stats = statsOf("a1", s);
    expect(stats.matches.map((m) => m.id).sort()).toEqual(["1", "2", "6"]);
    expect([stats.goals, stats.tournaments.length]).toEqual([2, 2]);
  });
});
