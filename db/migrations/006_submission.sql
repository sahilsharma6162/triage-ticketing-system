ALTER TABLE tickets ADD COLUMN IF NOT EXISTS submission_hash text;
CREATE UNIQUE INDEX IF NOT EXISTS customer_submission ON tickets(customer_id,submission_hash)
  WHERE submission_hash IS NOT NULL;
