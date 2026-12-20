ALTER TABLE tickets ADD COLUMN IF NOT EXISTS provider text;
CREATE INDEX IF NOT EXISTS pending_jobs ON tickets(id) WHERE routing_decision='pending';
