CREATE TABLE players (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  salt TEXT NOT NULL,
  password_hash TEXT NOT NULL
);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  player_id TEXT NOT NULL REFERENCES players(id),
  expires INTEGER NOT NULL
);
CREATE INDEX session_expiry ON sessions(expires);

CREATE TABLE duels (
  id TEXT PRIMARY KEY,
  host TEXT NOT NULL REFERENCES players(id),
  guest TEXT REFERENCES players(id),
  version INTEGER NOT NULL DEFAULT 0,
  state TEXT NOT NULL
);

CREATE TABLE auth_limits (
  key TEXT PRIMARY KEY,
  expires INTEGER NOT NULL,
  attempts INTEGER NOT NULL
);
CREATE INDEX auth_limit_expiry ON auth_limits(expires);
