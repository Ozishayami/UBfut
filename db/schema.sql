-- UBfut schema. Safe to run repeatedly: `npm run db:setup`.

create table if not exists teams (
  id text primary key check (id ~ '^[a-z0-9-]+$'),
  name text not null,
  code text not null check (char_length(code) between 2 and 4),
  color text not null check (color ~ '^#[0-9a-fA-F]{6}$'),
  -- Set for a department's team; empty for a faculty's own team.
  faculty_id text references teams check (faculty_id <> id),
  -- One side of a friendly: a name for one match, with no players or page.
  guest boolean not null default false
);
create unique index if not exists teams_name on teams (faculty_id, name) nulls not distinct where not guest;
create unique index if not exists teams_code on teams (faculty_id, code) nulls not distinct where not guest;

-- Cups that stay on the site between sessions. The standing ones come from lib/tournaments.ts.
create table if not exists tournaments (
  id text primary key check (id ~ '^[a-z0-9-]+$'),
  name text not null unique,
  played text not null default '',
  open_to text not null default '',
  per_faculty boolean not null default false,
  squad_size int check (squad_size between 7 and 50),
  -- The one level that may play, if it is limited.
  level int check (level between 100 and 900),
  about text not null default '',
  position int generated always as identity
);

-- One playing of a tournament, in one session.
create table if not exists competitions (
  id text primary key check (id ~ '^[a-z0-9-]+$'),
  tournament_id text not null references tournaments,
  faculty_id text references teams,
  name text not null,
  format text not null check (format in ('league', 'knockout')),
  season text not null,
  -- What its new matches start with; each match keeps its own.
  half_minutes int not null default 45 check (half_minutes between 5 and 45),
  break_minutes int not null default 15 check (break_minutes between 0 and 30)
);

create table if not exists competition_teams (
  competition_id text not null references competitions on delete cascade,
  team_id text not null references teams on delete cascade,
  primary key (competition_id, team_id)
);

-- One row per person. Shown publicly once approved. Matric numbers, phone numbers
-- and the like are never collected; the email used to sign in is in player_accounts.
create table if not exists players (
  id text primary key default gen_random_uuid()::text,
  team_id text not null references teams,
  name text not null,
  position text not null check (position in ('GK', 'DF', 'MF', 'FW')),
  level int not null check (level between 100 and 900),
  registered_at timestamptz not null default now(),
  -- Set by the faculty's Director of Sports (DOS), or by an approved team card.
  approved boolean not null default false,
  approved_by text
);

-- Who may edit a player's details. Private.
create table if not exists player_accounts (
  email text primary key check (email = lower(email)),
  player_id text unique references players on delete set null,
  -- The DOS turned down what they last sent.
  declined boolean not null default false
);
create table if not exists player_codes (
  id text primary key default gen_random_uuid()::text,
  email text not null,
  device text not null,
  code_hash text not null,
  tries int not null default 0,
  sent_at timestamptz not null default now()
);
create table if not exists player_sessions (
  token_hash text primary key,
  email text not null references player_accounts on delete cascade,
  expires_at timestamptz not null
);

-- A team's card for one session of a tournament. Whoever has the token is the coach.
create table if not exists cards (
  competition_id text not null,
  team_id text not null,
  token text not null unique,
  status text not null default 'open' check (status in ('open', 'sent', 'returned', 'approved')),
  formation text not null default '4-4-2',
  note text not null default '',
  sent_at timestamptz,
  approved_by text,
  primary key (competition_id, team_id),
  foreign key (competition_id, team_id) references competition_teams on delete cascade
);
-- What the coach last sent. slot is as in lineup_players; none means shortlisted.
create table if not exists card_players (
  competition_id text not null,
  team_id text not null,
  player_id text not null references players on delete cascade,
  shirt_number int not null check (shirt_number between 1 and 99),
  slot int check (slot between 1 and 11),
  primary key (competition_id, team_id, player_id),
  foreign key (competition_id, team_id) references cards on delete cascade
);
-- The squad as last approved. It stands while a changed card waits for the DOS.
create table if not exists squads (
  competition_id text not null,
  team_id text not null,
  player_id text not null references players on delete cascade,
  shirt_number int not null check (shirt_number between 1 and 99),
  -- One team per player in each session.
  primary key (competition_id, player_id),
  unique (competition_id, team_id, shirt_number),
  foreign key (competition_id, team_id) references cards on delete cascade
);

create table if not exists matches (
  id text primary key default gen_random_uuid()::text,
  -- Empty for a friendly.
  competition_id text references competitions,
  round text not null,
  home_team_id text not null references teams,
  away_team_id text not null references teams,
  kickoff timestamptz not null,
  venue text not null,
  status text not null default 'scheduled'
    check (status in ('scheduled', 'first_half', 'half_time', 'second_half', 'finished', 'postponed', 'void')),
  period_started_at timestamptz,
  half_minutes int not null check (half_minutes between 5 and 45),
  break_minutes int not null check (break_minutes between 0 and 30),
  break_started_at timestamptz,
  -- The voided match this one replaces. Voided matches stay, with their goals and cards.
  replay_of text references matches on delete set null,
  home_pens int check (home_pens >= 0),
  away_pens int check (away_pens >= 0),
  check (home_team_id <> away_team_id),
  check ((home_pens is null) = (away_pens is null)),
  check (status not in ('first_half', 'second_half') or period_started_at is not null)
);

-- Every change to when a match is played. Shown publicly.
create table if not exists moves (
  id text primary key default gen_random_uuid()::text,
  match_id text not null references matches on delete cascade,
  kind text not null check (kind in ('postponed', 'voided')),
  from_kickoff timestamptz not null,
  to_kickoff timestamptz,
  reason text not null default '',
  at timestamptz not null default now()
);

create table if not exists match_events (
  id text primary key default gen_random_uuid()::text,
  match_id text not null references matches on delete cascade,
  team_id text not null references teams,
  player_id text references players on delete set null,
  minute int not null check (minute between 1 and 130),
  kind text not null check (kind in ('goal', 'penalty', 'own_goal', 'yellow', 'red'))
);

create table if not exists lineups (
  match_id text not null references matches on delete cascade,
  team_id text not null references teams,
  formation text not null check (formation ~ '^[1-9](-[1-9]){1,4}$'),
  primary key (match_id, team_id)
);

-- slot 1 is the goalkeeper, 2 to 11 run from defence to attack; no slot means the bench.
create table if not exists lineup_players (
  match_id text not null,
  team_id text not null,
  player_id text not null references players on delete cascade,
  slot int check (slot between 1 and 11),
  primary key (match_id, player_id),
  unique (match_id, team_id, slot),
  foreign key (match_id, team_id) references lineups on delete cascade
);

-- A player goes off once and comes on once per match.
create table if not exists substitutions (
  id text primary key default gen_random_uuid()::text,
  match_id text not null,
  team_id text not null,
  off_id text references players on delete set null,
  on_id text references players on delete set null,
  minute int not null check (minute between 1 and 130),
  unique (match_id, off_id),
  unique (match_id, on_id),
  foreign key (match_id, team_id) references lineups on delete cascade
);

-- Plain text; blank lines separate paragraphs. A future published_at schedules the story.
create table if not exists news (
  id text primary key check (id ~ '^[a-z0-9-]+$'),
  title text not null,
  body text not null,
  tournament_id text references tournaments on delete set null,
  published_at timestamptz not null default now()
);

-- The one pitch people can ask to book. A single row; none means booking is closed.
create table if not exists pitch (
  id boolean primary key default true check (id),
  -- Hours are on the 24-hour clock.
  opens int not null check (opens between 0 and 23),
  closes int not null check (closes between 1 and 24),
  -- Naira for one hour.
  price int not null check (price >= 0),
  check (opens < closes)
);

-- Holds names and phone numbers: only the staff area may show them. Kept as the
-- booking history. A confirmed booking becomes a friendly in matches.
create table if not exists bookings (
  id text primary key default gen_random_uuid()::text,
  day date not null,
  hour int not null check (hour between 0 and 23),
  home text not null,
  away text not null,
  name text not null,
  phone text not null,
  -- What the hour cost when they asked, in naira.
  price int not null check (price >= 0),
  status text not null default 'requested' check (status in ('requested', 'confirmed', 'declined', 'cancelled')),
  match_id text references matches on delete set null,
  -- Hash of the token on the phone it was made from, so that phone can list it.
  device text not null,
  created_at timestamptz not null default now()
);

-- Requests to postpone. Holds names and phone numbers, like bookings.
create table if not exists postponements (
  id text primary key default gen_random_uuid()::text,
  match_id text not null references matches on delete cascade,
  team text not null,
  name text not null,
  phone text not null,
  reason text not null,
  preferred timestamptz not null,
  status text not null default 'requested' check (status in ('requested', 'approved', 'declined')),
  device text not null,
  created_at timestamptz not null default now()
);

-- Seasonal Best XI: one election a session. Voting is open between the two times.
create table if not exists elections (
  id text primary key check (id ~ '^[a-z0-9-]+$'),
  season text not null unique,
  opens_at timestamptz,
  closes_at timestamptz,
  check ((opens_at is null) = (closes_at is null))
);

-- Three players for each of the eleven places in lib/best-xi.ts. Names are copied
-- so past elections still read right if a player or team is removed.
create table if not exists nominees (
  id text primary key default gen_random_uuid()::text,
  election_id text not null references elections on delete cascade,
  slot int not null check (slot between 1 and 11),
  player_id text references players on delete set null,
  name text not null,
  team_id text references teams on delete set null,
  team_name text not null,
  -- Chosen by an admin when votes were level.
  picked boolean not null default false,
  unique (election_id, player_id),
  unique (id, election_id, slot)
);

-- Paid votes. One order is one payment: some nominees, each given the same number of votes.
-- Only 'paid' orders count. 'late' ones were paid after voting closed and need refunding.
create table if not exists vote_orders (
  -- Also the payment reference at Paystack.
  id text primary key,
  election_id text not null references elections on delete restrict,
  quantity int not null check (quantity > 0),
  -- What it cost, in naira.
  amount int not null check (amount > 0),
  status text not null default 'pending' check (status in ('pending', 'paid', 'late')),
  paid_at timestamptz,
  -- Same hash as in bookings.
  device text not null,
  created_at timestamptz not null default now(),
  unique (id, election_id)
);
create index if not exists vote_orders_election on vote_orders (election_id, status);

create table if not exists votes (
  order_id text not null,
  election_id text not null,
  slot int not null,
  nominee_id text not null,
  primary key (order_id, slot),
  foreign key (order_id, election_id) references vote_orders (id, election_id) on delete cascade,
  foreign key (nominee_id, election_id, slot) references nominees (id, election_id, slot) on delete restrict
);

-- Phones that take reminders, and where their browser says to send them.
create table if not exists push_devices (
  -- Same hash as in bookings.
  device text primary key,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null
);

-- Faculties a phone follows: it hears about every match of theirs.
create table if not exists follows (
  device text not null references push_devices on delete cascade,
  team_id text not null references teams on delete cascade,
  at timestamptz not null default now(),
  primary key (device, team_id)
);

-- Single matches a phone asked about.
create table if not exists reminders (
  device text not null references push_devices on delete cascade,
  match_id text not null references matches on delete cascade,
  at timestamptz not null default now(),
  primary key (device, match_id)
);

-- What has been sent, so nothing goes out twice.
create table if not exists notices (
  device text not null references push_devices on delete cascade,
  match_id text not null references matches on delete cascade,
  kind text not null,
  at timestamptz not null default now(),
  primary key (device, match_id, kind)
);

create table if not exists staff (
  id text primary key default gen_random_uuid()::text,
  email text not null unique check (email = lower(email)),
  name text not null,
  password_hash text not null,
  -- Admins alone postpone and void matches, and choose the other admins.
  admin boolean not null default false,
  -- Set for a faculty's Director of Sports, who can only reach that faculty's players and cards.
  faculty_id text references teams on delete cascade,
  check (not (admin and faculty_id is not null)),
  failed_sign_ins int not null default 0,
  locked_until timestamptz
);

alter table staff add column if not exists admin boolean not null default false;

-- Only a hash of the session token is kept, so a leaked table cannot sign anyone in.
create table if not exists sessions (
  token_hash text primary key,
  staff_id text not null references staff on delete cascade,
  expires_at timestamptz not null
);

create index if not exists matches_kickoff on matches (kickoff);
create index if not exists bookings_day on bookings (day);
create index if not exists bookings_device on bookings (device);
create index if not exists match_events_match on match_events (match_id);

-- The site reads as the database owner, on the server. With row level security on
-- and no policies, hosts that expose tables over a public API (Supabase) return nothing.
alter table teams enable row level security;
alter table tournaments enable row level security;
alter table competitions enable row level security;
alter table competition_teams enable row level security;
alter table players enable row level security;
alter table player_accounts enable row level security;
alter table player_codes enable row level security;
alter table player_sessions enable row level security;
alter table cards enable row level security;
alter table card_players enable row level security;
alter table squads enable row level security;
alter table matches enable row level security;
alter table match_events enable row level security;
alter table lineups enable row level security;
alter table lineup_players enable row level security;
alter table substitutions enable row level security;
alter table news enable row level security;
alter table pitch enable row level security;
alter table bookings enable row level security;
alter table postponements enable row level security;
alter table moves enable row level security;
alter table elections enable row level security;
alter table nominees enable row level security;
alter table vote_orders enable row level security;
alter table votes enable row level security;
alter table push_devices enable row level security;
alter table follows enable row level security;
alter table reminders enable row level security;
alter table notices enable row level security;
alter table staff enable row level security;
alter table sessions enable row level security;
