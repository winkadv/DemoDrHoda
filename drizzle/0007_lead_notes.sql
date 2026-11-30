CREATE TABLE "phone_lead_note" (
	"id" uuid PRIMARY KEY NOT NULL,
	"lead_id" uuid NOT NULL,
	"author_id" text NOT NULL,
	"body_enc" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "phone_lead_note" ADD CONSTRAINT "phone_lead_note_lead_id_phone_lead_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."phone_lead"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "phone_lead_note_idx" ON "phone_lead_note" USING btree ("lead_id","created_at");--> statement-breakpoint
-- Append-only like booking_note (plan 10.1).
GRANT SELECT, INSERT ON phone_lead_note TO app_rw;
--> statement-breakpoint
REVOKE UPDATE, DELETE, TRUNCATE ON phone_lead_note FROM app_rw;
--> statement-breakpoint
CREATE TRIGGER phone_lead_note_append_only BEFORE UPDATE OR DELETE ON phone_lead_note FOR EACH ROW EXECUTE FUNCTION forbid_history_change();
--> statement-breakpoint
CREATE TRIGGER phone_lead_note_no_truncate BEFORE TRUNCATE ON phone_lead_note FOR EACH STATEMENT EXECUTE FUNCTION forbid_history_change();
