-- Data preservation enforced by the database (plan 10.1).
-- app_rw is a NOLOGIN group role. Login users are created per environment and join it:
--   CREATE ROLE app_user LOGIN PASSWORD '...' IN ROLE app_rw;   (runbook, never in a migration)
-- app_rw can read, insert and update. It has NO DELETE and NO TRUNCATE on any table.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_rw') THEN
    CREATE ROLE app_rw NOLOGIN;
  END IF;
END
$$;
--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO app_rw;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA public TO app_rw;
--> statement-breakpoint
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app_rw;
--> statement-breakpoint
-- Tables created by later migrations (run as the migrator) get the same grants automatically.
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE ON TABLES TO app_rw;
--> statement-breakpoint
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO app_rw;
--> statement-breakpoint
-- Append-only history: no UPDATE for the app either.
REVOKE UPDATE ON audit_log, booking_status_event, booking_note FROM app_rw;
--> statement-breakpoint
-- Append-only also against the table owner: any UPDATE, DELETE or TRUNCATE raises.
CREATE OR REPLACE FUNCTION forbid_history_change() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Table % is append-only (plan 10.1): % is not allowed', TG_TABLE_NAME, TG_OP
    USING ERRCODE = 'insufficient_privilege';
END
$$;
--> statement-breakpoint
CREATE TRIGGER audit_log_append_only BEFORE UPDATE OR DELETE ON audit_log FOR EACH ROW EXECUTE FUNCTION forbid_history_change();
--> statement-breakpoint
CREATE TRIGGER audit_log_no_truncate BEFORE TRUNCATE ON audit_log FOR EACH STATEMENT EXECUTE FUNCTION forbid_history_change();
--> statement-breakpoint
CREATE TRIGGER booking_status_event_append_only BEFORE UPDATE OR DELETE ON booking_status_event FOR EACH ROW EXECUTE FUNCTION forbid_history_change();
--> statement-breakpoint
CREATE TRIGGER booking_status_event_no_truncate BEFORE TRUNCATE ON booking_status_event FOR EACH STATEMENT EXECUTE FUNCTION forbid_history_change();
--> statement-breakpoint
CREATE TRIGGER booking_note_append_only BEFORE UPDATE OR DELETE ON booking_note FOR EACH ROW EXECUTE FUNCTION forbid_history_change();
--> statement-breakpoint
CREATE TRIGGER booking_note_no_truncate BEFORE TRUNCATE ON booking_note FOR EACH STATEMENT EXECUTE FUNCTION forbid_history_change();
