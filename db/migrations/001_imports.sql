CREATE TABLE IF NOT EXISTS ticket_imports (
  import_key VARCHAR(100) PRIMARY KEY,
  fingerprint CHAR(64) NOT NULL,
  ticket_count INTEGER NOT NULL CHECK (ticket_count BETWEEN 1 AND 25),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS import_key VARCHAR(100) REFERENCES ticket_imports(import_key);
CREATE INDEX IF NOT EXISTS tickets_import_key_idx ON tickets(import_key) WHERE import_key IS NOT NULL;
