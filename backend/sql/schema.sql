CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;


CREATE TYPE user_role AS ENUM (
  'Player',
  'Author',
  'Admin'
);

CREATE TYPE instance_type AS ENUM (
  'Static',
  'Container',
  'Compose'
);

CREATE TYPE score_type AS ENUM (
  'Static',
  'Dynamic'
);

CREATE TYPE submission_status AS ENUM (
  'Wrong',
  'Correct'
);

CREATE TYPE conn_type AS ENUM (
  'TCP',
  'HTTP',
  'HTTPS'
);

CREATE TABLE IF NOT EXISTS configs (
  key TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'string',
  value TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general',
  description TEXT NOT NULL DEFAULT '',
  secret BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL,
  PRIMARY KEY(key)
);

CREATE TABLE IF NOT EXISTS teams (
  id SERIAL NOT NULL,
  name VARCHAR(64) UNIQUE NOT NULL,
  password_hash CHAR(64) NOT NULL,
  password_salt CHAR(32) NOT NULL,
  country VARCHAR(3),
  PRIMARY KEY(id)
);

CREATE TABLE IF NOT EXISTS users (
  id SERIAL NOT NULL,
  name VARCHAR(64) UNIQUE NOT NULL,
  email VARCHAR(256) UNIQUE NOT NULL,
  password_hash CHAR(64) NOT NULL,
  password_salt CHAR(32) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

  role user_role NOT NULL DEFAULT 'Player',
  team_id INTEGER,

  country VARCHAR(3),

  UNIQUE (id, team_id),
  FOREIGN KEY(team_id) REFERENCES teams(id) ON DELETE SET NULL,
  PRIMARY KEY(id)
);

CREATE TABLE IF NOT EXISTS categories (
  name VARCHAR(32) NOT NULL,
  PRIMARY KEY(name)
);

CREATE TABLE IF NOT EXISTS challenges (
  id SERIAL NOT NULL,
  name VARCHAR(128) UNIQUE NOT NULL,
  category VARCHAR(32) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  authors VARCHAR(64)[] NOT NULL DEFAULT '{}',
  tags VARCHAR(32)[] NOT NULL DEFAULT '{}',
  author_tags VARCHAR(32)[] NOT NULL DEFAULT '{}',
  instance_type instance_type NOT NULL DEFAULT 'Static',
  hidden BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL,

  max_points INTEGER NOT NULL CHECK (max_points >= 0),
  score_type score_type NOT NULL DEFAULT 'Dynamic',

  host TEXT NOT NULL DEFAULT '',
  port INTEGER NOT NULL DEFAULT 0 CHECK (port BETWEEN 0 AND 65535),
  conn_type conn_type NOT NULL DEFAULT 'TCP',
  hash_domain BOOLEAN NOT NULL DEFAULT FALSE, -- Append a random prefix to the domain (e.g., 00112233AABB.example.com)

  image TEXT NOT NULL DEFAULT '', -- Docker image
  compose TEXT NOT NULL DEFAULT '', -- Docker Compose YAML file content 
  lifetime INTEGER NOT NULL DEFAULT 0 CHECK (lifetime >= 0), -- Lifetime in seconds
  renewable BOOLEAN NOT NULL DEFAULT FALSE, -- Whether the instance can be renewed (reset the lifetime)
  envs JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(envs) = 'object'),
  max_memory INTEGER NOT NULL DEFAULT 0 CHECK (max_memory >= 0), -- Memory in MB (e.g., '512' for 512 MB)
  max_cpu NUMERIC(10,3) NOT NULL DEFAULT 0 CHECK (max_cpu >= 0), -- CPUs as float (e.g., '1.5' for 1.5 CPUs)

  UNIQUE (sort_order) DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY(category) REFERENCES categories(name),
  PRIMARY KEY(id)
);

CREATE TABLE IF NOT EXISTS attachments (
  chall_id INTEGER NOT NULL,
  name VARCHAR(128) NOT NULL,
  hash VARCHAR(64) NOT NULL,
  UNIQUE (chall_id, hash),
  FOREIGN KEY(chall_id) REFERENCES challenges(id) ON DELETE CASCADE,
  PRIMARY KEY(chall_id, name)
);

CREATE TABLE IF NOT EXISTS flags (
  chall_id INTEGER NOT NULL,
  flag VARCHAR(256) UNIQUE NOT NULL,
  regex BOOLEAN NOT NULL DEFAULT FALSE,
  FOREIGN KEY(chall_id) REFERENCES challenges(id) ON DELETE CASCADE,
  PRIMARY KEY(chall_id, flag)
);

CREATE TABLE IF NOT EXISTS instances (
  chall_id INTEGER NOT NULL,
  team_id INTEGER NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  host TEXT NOT NULL,
  port INTEGER UNIQUE CHECK (port BETWEEN 0 AND 65535),
  docker_id VARCHAR(64), -- Docker instance ID (container ID or compose project name)
  FOREIGN KEY(team_id) REFERENCES teams(id) ON DELETE CASCADE,
  FOREIGN KEY(chall_id) REFERENCES challenges(id) ON DELETE CASCADE,
  PRIMARY KEY(chall_id, team_id)
);

CREATE TABLE IF NOT EXISTS submissions (
  id SERIAL NOT NULL,
  chall_id INTEGER NOT NULL,
  team_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  status submission_status NOT NULL,
  flag TEXT NOT NULL,
  timestamp TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(chall_id) REFERENCES challenges(id) ON DELETE CASCADE,
  FOREIGN KEY(team_id) REFERENCES teams(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id, team_id) REFERENCES users(id, team_id) ON DELETE CASCADE,
  PRIMARY KEY(id)
);


CREATE INDEX idx_users_team_role ON users (team_id, role) WHERE team_id IS NOT NULL;

CREATE INDEX idx_challenges_visible_cat ON challenges (category, id) WHERE hidden = FALSE;

CREATE INDEX idx_instances_team_id ON instances (team_id);
CREATE INDEX idx_instances_expires_at ON instances (expires_at);

CREATE INDEX idx_submissions_chall_id ON submissions (chall_id);
CREATE INDEX idx_submissions_team_id ON submissions (team_id);
CREATE INDEX idx_submissions_user_team ON submissions (user_id, team_id);

CREATE INDEX idx_submissions_first_bloods ON submissions (chall_id, timestamp ASC, id) INCLUDE (user_id, team_id) WHERE status = 'Correct';
CREATE INDEX idx_submissions_last_solves ON submissions (team_id, timestamp DESC) INCLUDE (user_id, chall_id, id) WHERE status = 'Correct';

CREATE UNIQUE INDEX idx_unique_solve ON submissions (team_id, chall_id) WHERE status = 'Correct';
