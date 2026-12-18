CREATE OR REPLACE FUNCTION notify_ticket_change() RETURNS trigger AS $$
BEGIN
  PERFORM pg_notify('ticket_changed',coalesce(NEW.customer_id::text,'staff'));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS ticket_change ON tickets;
CREATE TRIGGER ticket_change AFTER INSERT OR UPDATE ON tickets FOR EACH ROW EXECUTE FUNCTION notify_ticket_change();
