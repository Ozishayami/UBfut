import { defaultTeams } from "./faculties.ts";
import { score } from "./football.ts";
import { guest } from "./guests.ts";
import { FRIENDLY, TOURNAMENT } from "./schedule.ts";
import { PERMANENT } from "./tournaments.ts";
import type { Competition, EventKind, League, Match, MatchEvent, Move, Player, Position, Team } from "./types";

// Invented season used until DATABASE_URL is set, and by `npm run db:seed`.
// Faculties are real; every player, fixture and result here is made up.

/** Eight faculties and eight Engineering departments have squads; the rest are listed without players. */
const FACULTY_SIDES = ["engineering", "law", "medicine", "social-sciences", "management-sciences", "agriculture", "arts", "life-sciences"];

const FIRST = ["Osaze", "Efosa", "Chidi", "Tunde", "Ọsagie", "Emeka", "Ibrahim", "Nosa", "Kelechi", "Femi", "Uyi", "Tega", "Aminu", "Eghosa", "Ifeanyi", "Segun", "Oghenero", "Imade"];
const LAST = ["Igbinedo", "Okafor", "Adewale", "Ẹhigie", "Omoregie", "Eze", "Bello", "Aigbe", "Nwosu", "Ogunleye", "Osadolor", "Efe", "Musa", "Idahosa", "Uche", "Balogun", "Oghogho", "Iyamu", "Danjuma"];
const SQUAD: Position[] = ["GK", "DF", "DF", "DF", "DF", "MF", "MF", "MF", "FW", "FW", "FW", "GK", "MF", "DF"];
const VENUE = "University pitch";

const MIN = 60_000;
const DAY = 24 * 60 * MIN;

export function sampleLeague(now = new Date()): League {
  const teams = defaultTeams();
  const teamIds = FACULTY_SIDES;
  const departmentIds = teams.filter((t) => t.facultyId === "engineering").slice(0, 8).map((t) => t.id);
  const sides = [...teamIds, ...departmentIds];

  const players: Player[] = sides.flatMap((teamId, t) =>
    SQUAD.map((position, i) => {
      const n = t * SQUAD.length + i;
      return {
        id: `${teamId}-${i + 1}`,
        teamId,
        name: `${FIRST[n % FIRST.length]} ${LAST[n % LAST.length]}`,
        position,
        level: (1 + ((n * 7) % 5)) * 100,
      };
    }),
  );
  // Each faculty's Sophomore Cup squad is numbered from 21 in its ids, and is all 200 level.
  const SOPHOMORE = 20;
  for (const teamId of teamIds)
    for (const [i, position] of SQUAD.entries()) {
      const n = players.length;
      players.push({ id: `${teamId}-${SOPHOMORE + i + 1}`, teamId, name: `${FIRST[n % FIRST.length]} ${LAST[n % LAST.length]}`, position, level: 200 });
    }
  const offset = (matchId: string) => (matchId.startsWith("cup-") ? SOPHOMORE : 0);

  let state = 20;
  const random = () => (state = (state * 16807) % 2147483647) / 2147483647;
  const matches: Match[] = [];
  const events: MatchEvent[] = [];

  const addEvent = (matchId: string, teamId: string, minute: number, kind: EventKind) => {
    const forwardIndex = kind === "own_goal" ? 2 : kind === "yellow" ? 5 : random() < 0.65 ? 8 : 6;
    const shirt = forwardIndex + Math.floor(random() * (kind === "goal" && forwardIndex === 8 ? 3 : 2)) + 1;
    events.push({ id: `${matchId}-${events.length}`, matchId, teamId, playerId: `${teamId}-${shirt + offset(matchId)}`, minute, kind });
  };
  const addMatch = (m: Pick<Match, "id" | "competitionId" | "round" | "homeTeamId" | "awayTeamId"> & Partial<Match> & { kickoff: string }) => {
    const match: Match = {
      venue: VENUE,
      status: "scheduled",
      periodStartedAt: null,
      homePens: null,
      awayPens: null,
      ...TOURNAMENT,
      breakStartedAt: null,
      replayOf: null,
      ...m,
    };
    matches.push(match);
    return match;
  };
  const randomResult = (m: Match) => {
    for (const teamId of [m.homeTeamId, m.awayTeamId]) {
      const goals = Math.floor(random() * 3.6);
      for (let g = 0; g < goals; g++) addEvent(m.id, teamId, 1 + Math.floor(random() * 89), random() < 0.12 ? "penalty" : "goal");
      if (random() < 0.6) addEvent(m.id, teamId, 1 + Math.floor(random() * 89), "yellow");
    }
  };
  /** 16:00 in Benin City (UTC+1), `days` from today. */
  const at = (days: number, hourUtc = 15) => {
    const d = new Date(now.getTime() + days * DAY);
    d.setUTCHours(hourUtc, 0, 0, 0);
    return d.toISOString();
  };
  const ago = (minutes: number) => new Date(now.getTime() - minutes * MIN).toISOString();

  const nextHour = Math.ceil(now.getTime() / (60 * MIN)) * 60 * MIN;

  // Round robin (circle method): 7 rounds, 3 played, the 4th under way now.
  const rotation = departmentIds.slice(1);
  for (let round = 0; round < 7; round++) {
    const order = [departmentIds[0], ...rotation];
    for (let i = 0; i < 4; i++) {
      const pair = [order[i], order[7 - i]];
      if (round % 2) pair.reverse();
      const base = {
        id: `league-r${round + 1}-${i + 1}`,
        competitionId: "engineering-deans-cup-2026-27",
        round: `Round ${round + 1}`,
        homeTeamId: pair[0],
        awayTeamId: pair[1],
      };
      if (round < 3) {
        randomResult(addMatch({ ...base, kickoff: at((round - 3) * 7 + (i > 1 ? 1 : 0), i % 2 ? 13 : 15), status: "finished" }));
      } else if (round === 3 && i === 0) {
        addMatch({ ...base, kickoff: ago(80), status: "second_half", periodStartedAt: ago(18) });
        addEvent(base.id, pair[0], 12, "goal");
        addEvent(base.id, pair[1], 31, "goal");
        addEvent(base.id, pair[1], 40, "yellow");
        addEvent(base.id, pair[0], 57, "goal");
      } else if (round === 3 && i === 1) {
        addMatch({ ...base, kickoff: ago(210), status: "finished" });
        addEvent(base.id, pair[1], 9, "penalty");
      } else if (round === 3) {
        addMatch({ ...base, kickoff: new Date(nextHour + (2 * i - 3) * 60 * MIN).toISOString() });
      } else {
        addMatch({ ...base, kickoff: at((round - 3) * 7 + (i > 1 ? 1 : 0), i % 2 ? 13 : 15) });
      }
    }
    rotation.unshift(rotation.pop()!);
  }

  // Knockout: quarter-finals played, semi-finals drawn.
  const winners: string[] = [];
  for (let i = 0; i < 4; i++) {
    const [home, away] = [teamIds[i], teamIds[i + 4]];
    const m = addMatch({ id: `cup-qf${i + 1}`, competitionId: "sophomore-cup-2026-27", round: "Quarter-final", homeTeamId: home, awayTeamId: away, kickoff: at(-10 + (i > 1 ? 1 : 0), i % 2 ? 13 : 15), status: "finished" });
    randomResult(m);
    const goals = (team: string) => events.filter((e) => e.matchId === m.id && e.teamId === team && e.kind !== "yellow").length;
    if (goals(home) === goals(away)) [m.homePens, m.awayPens] = [4, 3];
    winners.push(goals(home) >= goals(away) ? home : away);
  }
  for (let i = 0; i < 2; i++) {
    addMatch({ id: `cup-sf${i + 1}`, competitionId: "sophomore-cup-2026-27", round: "Semi-final", homeTeamId: winners[i * 2], awayTeamId: winners[i * 2 + 1], kickoff: at(1, i ? 15 : 13) });
  }

  // Last session's VC Cup, played to the final. The next is a session away.
  let left = teamIds;
  for (const [round, id, daysAgo] of [["Quarter-final", "qf", 230], ["Semi-final", "sf", 223], ["Final", "final", 216]] as const) {
    const through: string[] = [];
    for (let i = 0; i < left.length; i += 2) {
      const m = addMatch({ id: `vc-${id}${i / 2 + 1}`, competitionId: "vc-cup-2025-26", round, homeTeamId: left[i], awayTeamId: left[i + 1], kickoff: at(-daysAgo + i / 2), status: "finished" });
      randomResult(m);
      const s = score(m, events);
      if (s.home === s.away) [m.homePens, m.awayPens] = [3, 4];
      through.push(s.home > s.away ? m.homeTeamId : m.awayTeamId);
    }
    left = through;
  }

  // Squads list eleven starters first, in slot order, then three substitutes.
  const formations = ["4-3-3", "4-2-3-1", "4-4-2", "4-1-4-1"];
  const lineups = matches
    .filter((m) => m.status !== "scheduled")
    .flatMap((m) => [m.homeTeamId, m.awayTeamId].map((teamId) => {
      const ids = SQUAD.map((_, i) => `${teamId}-${i + 1 + offset(m.id)}`);
      return { matchId: m.id, teamId, formation: formations[sides.indexOf(teamId) % formations.length], starters: ids.slice(0, 11), bench: ids.slice(11) };
    }));
  const live = matches.find((m) => m.status === "second_half")!;
  const substitutions = [
    { teamId: live.awayTeamId, off: 8, on: 13, minute: 46 },
    { teamId: live.homeTeamId, off: 5, on: 14, minute: 59 },
  ].map(({ teamId, off, on, minute }, i) => ({ id: `${live.id}-sub-${i}`, matchId: live.id, teamId, offId: `${teamId}-${off}`, onId: `${teamId}-${on}`, minute }));

  // Friendlies people booked the pitch for: one or two a day, clear of the tournaments.
  const guests: Team[] = [];
  const names = ["Hall 3 Lions", "Ekosodin FC", "Law 200 Level", "BDPA United", "Physics Finalists", "Hall 1 Rangers", "Osasogie Stars"];
  const addFriendly = (n: number, days: number, hourUtc: number, status: Match["status"] = "scheduled") => {
    const id = `friendly-${n + 1}`;
    const home = guest(`${id}-home`, names[n % names.length], "home");
    const away = guest(`${id}-away`, names[(n + 3) % names.length], "away");
    guests.push(home, away);
    return addMatch({ id, competitionId: null, round: "", homeTeamId: home.id, awayTeamId: away.id, kickoff: at(days, hourUtc), status, ...FRIENDLY });
  };
  const played = addFriendly(0, -2, 15, "finished");
  for (const [i, teamId] of [played.homeTeamId, played.homeTeamId, played.awayTeamId].entries()) events.push({ id: `${played.id}-${i}`, matchId: played.id, teamId, playerId: null, minute: 9 + i * 15, kind: "goal" });
  for (let day = 1; day < 14; day++) {
    addFriendly(day * 2, day, 7 + (day % 4));
    if (day % 2) addFriendly(day * 2 + 1, day, 17);
  }
  const moved = matches.find((m) => m.id === "friendly-4")!;
  const moves: Move[] = [{ id: "move-1", matchId: moved.id, kind: "postponed", from: at(0, 17), to: moved.kickoff, reason: "The pitch was waterlogged.", at: at(-1, 12) }];

  const competitions: Competition[] = [
    { id: "vc-cup-2025-26", tournamentId: "vc-cup", facultyId: null, name: "VC Cup", format: "knockout", season: "2025/26", ...TOURNAMENT, teamIds },
    { id: "engineering-deans-cup-2026-27", tournamentId: "deans-cup", facultyId: "engineering", name: "Engineering Dean’s Cup", format: "league", season: "2026/27", ...TOURNAMENT, teamIds: departmentIds },
    { id: "sophomore-cup-2026-27", tournamentId: "sophomore-cup", facultyId: null, name: "Sophomore Cup", format: "knockout", season: "2026/27", ...TOURNAMENT, teamIds },
  ];
  return {
    tournaments: PERMANENT,
    competitions,
    squads: competitions.flatMap((c) => c.teamIds.flatMap((teamId) => SQUAD.map((_, i) => ({ competitionId: c.id, teamId, playerId: `${teamId}-${i + 1 + (c.tournamentId === "sophomore-cup" ? SOPHOMORE : 0)}`, shirtNumber: i + 1 })))),
    teams,
    guests,
    moves,
    players,
    matches,
    events,
    lineups,
    substitutions,
    news: [
      {
        id: "cup-semi-finals-set",
        title: "Sophomore Cup semi-finals are set",
        body: "The four quarter-finals are done and the semi-final line-up is complete.\n\nBoth ties are played on the same day. Level matches go straight to penalties, with no extra time.",
        publishedAt: ago(5 * 60),
        tournamentId: "sophomore-cup",
      },
      {
        id: "league-reaches-halfway",
        title: "Engineering Dean’s Cup reaches the halfway point",
        body: "Round 4 is under way, which leaves every department with three matches to play after today.\n\nThe table updates as soon as each match finishes.",
        publishedAt: ago(26 * 60),
        tournamentId: "deans-cup",
      },
      {
        id: "squad-lists-published",
        title: "Squad lists are now published",
        body: "Registered players are listed under More, then Players. Search by name or filter by team.\n\nIf something is wrong, tell your faculty’s Director of Sports.",
        publishedAt: ago(9 * 24 * 60),
        tournamentId: null,
      },
    ],
  };
}
