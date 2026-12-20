CREATE TABLE IF NOT EXISTS reviews (
 ticket_id integer REFERENCES tickets(id),
 version integer NOT NULL,
 reviewer integer NOT NULL REFERENCES users(id),
 previous_category text,
 corrected_category text NOT NULL,
 urgency text NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(ticket_id,version)
);
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS escalated_at timestamptz;
CREATE OR REPLACE VIEW open_queue AS
 SELECT id,title,description,category,confidence,routing_decision,routed_to,created_at,import_key,
 customer_id,agent_id,status,urgency,version,resolved_at,
 created_at + CASE urgency WHEN 'high' THEN interval '4 hours'
 WHEN 'medium' THEN interval '24 hours' ELSE interval '72 hours' END AS due_at,provider,escalated_at
 FROM tickets WHERE status IN ('open','in_progress');
