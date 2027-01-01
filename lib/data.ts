import "server-only";
import { connection } from "next/server";
import type { ISql } from "postgres";
import { getSql } from "./db";
import { sampleLeague } from "./sample";
import type { Competition, League, Lineup, Match, MatchEvent, Move, NewsItem, Player, SquadPlace, Substitution, Team, Tournament } from "./types";

export const usingSampleData = () => !process.env.DATABASE_URL;

const TTL = 5_000;
// On globalThis because pages and route handlers are bundled apart, and a write must clear it for both.
const cache = globalThis as { ubfutLeague?: { at: number; league: Promise<League> } };

/**
 * The whole season. Small enough (a few hundred rows) to load at once; shared
 * between requests for five seconds so live polling does not multiply queries.
 */
export async function getLeague(): Promise<League> {
  await connection();
  if (usingSampleData()) return sampleLeague();
  const cached = cache.ubfutLeague;
  if (cached && Date.now() - cached.at < TTL) return cached.league;
  const entry = { at: Date.now(), league: queryLeague(getSql()) };
  cache.ubfutLeague = entry;
  entry.league.catch(() => {
    if (cache.ubfutLeague === entry) cache.ubfutLeague = undefined;
  });
  return entry.league;
}

/** Call after a write so this server shows it at once; others catch up within TTL. */
export function forgetLeague() {
  cache.ubfutLeague = undefined;
}

/** Uncached read; pass a transaction to see the season as that transaction does. */
export async function queryLeague(sql: ISql): Promise<League> {
  const [competitions, teams, players, matches, events, news, lineups, substitutions, tournaments, guests, moves, squads] = await Promise.all([
    sql<Competition[]>`
      select c.id, c.tournament_id, c.faculty_id, c.name, c.format, c.season, c.half_minutes, c.break_minutes,
        coalesce(array_agg(ct.team_id) filter (where ct.team_id is not null), '{}') as team_ids
      from competitions c left join competition_teams ct on ct.competition_id = c.id
      group by c.id order by c.format, c.name`,
    sql<Team[]>`select id, name, code, color, faculty_id from teams where not guest order by name`,
    sql<Player[]>`select id, team_id, name, position, level from players where approved order by name`,
    sql<(Omit<Match, "kickoff" | "periodStartedAt" | "breakStartedAt"> & { kickoff: Date; periodStartedAt: Date | null; breakStartedAt: Date | null })[]>`
      select id, competition_id, round, home_team_id, away_team_id, kickoff, venue, status, period_started_at, home_pens, away_pens, half_minutes, break_minutes, break_started_at, replay_of
      from matches order by kickoff`,
    sql<MatchEvent[]>`select id, match_id, team_id, player_id, minute, kind from match_events order by minute`,
    sql<(Omit<NewsItem, "publishedAt"> & { publishedAt: Date })[]>`select id, title, body, published_at, tournament_id from news where published_at <= now() order by published_at desc limit 50`,
    sql<(Omit<Lineup, "starters"> & { starters: { slot: number; id: string }[] })[]>`
      select l.match_id, l.team_id, l.formation,
        coalesce(json_agg(json_build_object('slot', p.slot, 'id', p.player_id)) filter (where p.slot is not null), '[]') as starters,
        coalesce(array_agg(p.player_id) filter (where p.player_id is not null and p.slot is null), '{}') as bench
      from lineups l left join lineup_players p using (match_id, team_id)
      group by l.match_id, l.team_id`,
    sql<Substitution[]>`select id, match_id, team_id, off_id, on_id, minute from substitutions order by minute`,
    sql<Tournament[]>`select id, name, played, open_to, per_faculty, squad_size, level, about from tournaments order by position`,
    sql<Team[]>`select id, name, code, color, faculty_id from teams where guest`,
    sql<(Omit<Move, "from" | "to" | "at"> & { from: Date; to: Date | null; at: Date })[]>`select id, match_id, kind, from_kickoff as "from", to_kickoff as "to", reason, at from moves order by at`,
    sql<SquadPlace[]>`select competition_id, team_id, player_id, shirt_number from squads order by shirt_number`,
  ]);
  return {
    tournaments: [...tournaments],
    competitions: [...competitions],
    teams: [...teams],
    guests: [...guests],
    moves: moves.map((m) => ({ ...m, from: m.from.toISOString(), to: m.to?.toISOString() ?? null, at: m.at.toISOString() })),
    players: [...players],
    squads: [...squads],
    matches: matches.map((m) => ({ ...m, kickoff: m.kickoff.toISOString(), periodStartedAt: m.periodStartedAt?.toISOString() ?? null, breakStartedAt: m.breakStartedAt?.toISOString() ?? null })),
    events: [...events],
    lineups: lineups.map((l) => ({ ...l, starters: Array.from({ length: 11 }, (_, i) => l.starters.find((s) => s.slot === i + 1)?.id ?? null) })),
    substitutions: [...substitutions],
    news: news.map((n) => ({ ...n, publishedAt: n.publishedAt.toISOString() })),
  };
}
