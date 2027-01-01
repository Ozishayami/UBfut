export type Status = "scheduled" | "first_half" | "half_time" | "second_half" | "finished" | "postponed" | "void";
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
  /** The one level that may play, such as 200 for the Sophomore Cup. */
  level: number | null;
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
  /** What its new matches start with; each match keeps its own. */
  halfMinutes: number;
  breakMinutes: number;
  teamIds: string[];
};
/** A faculty side, or a department side when it belongs to a faculty. */
export type Team = { id: string; name: string; code: string; color: string; facultyId: string | null };
/** One person, whichever teams they turn out for. */
export type Player = {
  id: string;
  /** Their department, or their faculty when it has none. */
  teamId: string;
  name: string;
  position: Position;
  level: number;
};
/** A player named on a team's approved card for one session of a tournament. */
export type SquadPlace = { competitionId: string; teamId: string; playerId: string; shirtNumber: number };
export type Match = {
  id: string;
  /** Null for a friendly. */
  competitionId: string | null;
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
  halfMinutes: number;
  breakMinutes: number;
  /** ISO timestamp of when the break started. */
  breakStartedAt: string | null;
  /** The voided match this one replaces. */
  replayOf: string | null;
};
/** A change to when a match is played. Kept for good, and shown publicly. */
export type Move = { id: string; matchId: string; kind: "postponed" | "voided"; from: string; /** Null when the new time wasn't settled yet. */ to: string | null; reason: string; /** When this was decided. */ at: string };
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
  /** The two sides of each friendly. They have no players or pages. */
  guests: Team[];
  /** Verified players only. */
  players: Player[];
  squads: SquadPlace[];
  matches: Match[];
  events: MatchEvent[];
  lineups: Lineup[];
  substitutions: Substitution[];
  /** Oldest first. */
  moves: Move[];
  /** Newest first. */
  news: NewsItem[];
};
