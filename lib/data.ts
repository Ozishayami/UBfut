import "server-only";
import { connection } from "next/server";
import { getSql } from "./db";
import { sampleLeague } from "./sample";
import type { Competition, League, Match, MatchEvent, NewsItem, Player, Team } from "./types";

export const usingSampleData = () => !process.env.DATABASE_URL;

const TTL = 5_000;
let cached: { at: number; league: Promise<League> } | undefined;

/**
 * The whole season. Small enough (a few hundred rows) to load at once; shared
 * between requests for five seconds so live polling does not multiply queries.
 */
export async function getLeague(): Promise<League> {
  await connection();
  if (usingSampleData()) return sampleLeague();
  if (cached && Date.now() - cached.at < TTL) return cached.league;
  const entry = { at: Date.now(), league: queryLeague() };
  cached = entry;
  entry.league.catch(() => {
    if (cached === entry) cached = undefined;
  });
  return entry.league;
}

/** Call after a write so this server shows it at once; others catch up within TTL. */
export function forgetLeague() {
  cached = undefined;
}

async function queryLeague(): Promise<League> {
  const sql = getSql();
  const [competitions, teams, players, matches, events, news] = await Promise.all([
    sql<Competition[]>`
      select c.id, c.name, c.format, c.season, c.half_minutes,
        coalesce(array_agg(ct.team_id) filter (where ct.team_id is not null), '{}') as team_ids
      from competitions c left join competition_teams ct on ct.competition_id = c.id
      group by c.id order by c.format, c.name`,
    sql<Team[]>`select id, name, code, color from teams order by name`,
    sql<Player[]>`select id, team_id, name, shirt_number, position, level from players order by shirt_number`,
    sql<(Omit<Match, "kickoff" | "periodStartedAt"> & { kickoff: Date; periodStartedAt: Date | null })[]>`
      select id, competition_id, round, home_team_id, away_team_id, kickoff, venue, status, period_started_at, home_pens, away_pens
      from matches order by kickoff`,
    sql<MatchEvent[]>`select id, match_id, team_id, player_id, minute, kind from match_events order by minute`,
    sql<(Omit<NewsItem, "publishedAt"> & { publishedAt: Date })[]>`select id, title, body, published_at from news where published_at <= now() order by published_at desc limit 50`,
  ]);
  return {
    competitions: [...competitions],
    teams: [...teams],
    players: [...players],
    matches: matches.map((m) => ({ ...m, kickoff: m.kickoff.toISOString(), periodStartedAt: m.periodStartedAt?.toISOString() ?? null })),
    events: [...events],
    news: news.map((n) => ({ ...n, publishedAt: n.publishedAt.toISOString() })),
  };
}
