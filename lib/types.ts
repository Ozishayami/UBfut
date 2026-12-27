export type Status = "scheduled" | "first_half" | "half_time" | "second_half" | "finished" | "postponed";
export type EventKind = "goal" | "penalty" | "own_goal" | "yellow" | "red";
export type Position = "GK" | "DF" | "MF" | "FW";

/** A cup that stays on the site between sessions. Empty text means staff haven't filled it in. */
export type Tournament = {
  id: string;
  name: string;
  /** How often it is played. */
  played: string;
  openTo: string;
  /** Every faculty runs its own, between its departments. */
  perFaculty: boolean;
  /** Players each team may register for it, if there is a set number. */
  squadSize: number | null;
  about: string;
};
/** One playing of a tournament, in one session. */
export type Competition = {
  id: string;
  tournamentId: string;
  /** Set when the tournament is run separately by each faculty. */
  facultyId: string | null;
  name: string;
  format: "league" | "knockout";
  season: string;
  /** Length of one half in minutes; campus matches are sometimes shorter than 45. */
  halfMinutes: number;
  teamIds: string[];
};
/** A faculty side, or a department side when it belongs to a faculty. */
export type Team = { id: string; name: string; code: string; color: string; facultyId: string | null };
export type Player = {
  id: string;
  teamId: string;
  name: string;
  shirtNumber: number;
  position: Position;
  level: number;
};
export type Match = {
  id: string;
  competitionId: string;
  round: string;
  homeTeamId: string;
  awayTeamId: string;
  /** ISO timestamp */
  kickoff: string;
  venue: string;
  status: Status;
  /** ISO timestamp of when the current half started; drives the match clock. */
  periodStartedAt: string | null;
  homePens: number | null;
  awayPens: number | null;
};
export type MatchEvent = {
  id: string;
  matchId: string;
  /** Team of the player involved. An own goal counts for the other team. */
  teamId: string;
  playerId: string | null;
  minute: number;
  kind: EventKind;
};
export type Lineup = {
  matchId: string;
  teamId: string;
  formation: string;
  /** Eleven slots: goalkeeper, then each line from defence to attack, right to left. */
  starters: (string | null)[];
  bench: string[];
};
export type Substitution = {
  id: string;
  matchId: string;
  teamId: string;
  offId: string | null;
  onId: string | null;
  minute: number;
};
/** Body is plain text; blank lines separate paragraphs. */
export type NewsItem = { id: string; title: string; body: string; publishedAt: string; tournamentId: string | null };
export type League = {
  /** In display order. */
  tournaments: Tournament[];
  competitions: Competition[];
  teams: Team[];
  players: Player[];
  matches: Match[];
  events: MatchEvent[];
  lineups: Lineup[];
  substitutions: Substitution[];
  /** Newest first. */
  news: NewsItem[];
};
