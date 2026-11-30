CREATE TYPE "public"."lead_status" AS ENUM('new', 'contacted');--> statement-breakpoint
CREATE TABLE "phone_lead" (
	"id" uuid PRIMARY KEY NOT NULL,
	"phone_enc" text NOT NULL,
	"phone_bidx" text NOT NULL,
	"locale" "locale" NOT NULL,
	"status" "lead_status" DEFAULT 'new' NOT NULL,
	"source" text DEFAULT 'footer' NOT NULL,
	"page_path" text,
	"consent_at" timestamp with time zone NOT NULL,
	"consent_version" text NOT NULL,
	"ip_hash" text,
	"assigned_to" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	"archived_by" text
);
--> statement-breakpoint
CREATE TABLE "phone_lead_status_event" (
	"id" uuid PRIMARY KEY NOT NULL,
	"lead_id" uuid NOT NULL,
	"from_status" "lead_status",
	"to_status" "lead_status" NOT NULL,
	"actor_id" text,
	"note_enc" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "phone_lead_status_event" ADD CONSTRAINT "phone_lead_status_event_lead_id_phone_lead_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."phone_lead"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "phone_lead_status_created_idx" ON "phone_lead" USING btree ("status","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "phone_lead_bidx_idx" ON "phone_lead" USING btree ("phone_bidx");--> statement-breakpoint
CREATE INDEX "phone_lead_event_idx" ON "phone_lead_status_event" USING btree ("lead_id","created_at");--> statement-breakpoint
-- Same protections as booking requests (plan 10.1): the app role reads, inserts and updates leads,
-- never deletes; the status history is append-only.
GRANT SELECT, INSERT, UPDATE ON phone_lead TO app_rw;
--> statement-breakpoint
GRANT SELECT, INSERT ON phone_lead_status_event TO app_rw;
--> statement-breakpoint
REVOKE UPDATE, DELETE, TRUNCATE ON phone_lead_status_event FROM app_rw;
--> statement-breakpoint
REVOKE DELETE, TRUNCATE ON phone_lead FROM app_rw;
--> statement-breakpoint
CREATE TRIGGER phone_lead_status_event_append_only BEFORE UPDATE OR DELETE ON phone_lead_status_event FOR EACH ROW EXECUTE FUNCTION forbid_history_change();
--> statement-breakpoint
CREATE TRIGGER phone_lead_status_event_no_truncate BEFORE TRUNCATE ON phone_lead_status_event FOR EACH STATEMENT EXECUTE FUNCTION forbid_history_change();
