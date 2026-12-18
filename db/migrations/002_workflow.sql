CREATE TABLE IF NOT EXISTS users (
 id serial PRIMARY KEY,
 email text UNIQUE NOT NULL,
 password_hash text NOT NULL,
 role text NOT NULL DEFAULT 'customer' CHECK(role IN ('customer','agent','admin'))
);
CREATE TABLE IF NOT EXISTS sessions (
 token_hash text PRIMARY KEY,
 user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 expires_at timestamptz NOT NULL
);
ALTER TABLE tickets
 ADD COLUMN IF NOT EXISTS customer_id integer REFERENCES users(id),
 ADD COLUMN IF NOT EXISTS agent_id integer REFERENCES users(id),
 ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','in_progress','resolved','closed')),
 ADD COLUMN IF NOT EXISTS urgency text NOT NULL DEFAULT 'medium' CHECK(urgency IN ('low','medium','high')),
 ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 0,
 ADD COLUMN IF NOT EXISTS resolved_at timestamptz;
CREATE INDEX IF NOT EXISTS customer_tickets ON tickets(customer_id,created_at DESC);
CREATE TABLE IF NOT EXISTS ticket_events (
 ticket_id integer REFERENCES tickets(id),
 version integer,
 actor integer NOT NULL REFERENCES users(id),
 status text NOT NULL,
 urgency text NOT NULL,
 agent_id integer REFERENCES users(id),
 occurred_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(ticket_id,version)
);
CREATE OR REPLACE VIEW open_queue AS
 SELECT *, created_at + CASE urgency WHEN 'high' THEN interval '4 hours'
 WHEN 'medium' THEN interval '24 hours' ELSE interval '72 hours' END AS due_at
 FROM tickets WHERE status IN ('open','in_progress');
