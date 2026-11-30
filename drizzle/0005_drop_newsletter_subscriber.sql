-- approved-destructive: owner 2026-10-13 newsletter_subscriber unused since v0.6 (no email); owner approved dropping it
-- manual-apply: held by scripts/migrate.mjs until MIGRATE_ALLOW contains 0005_drop_newsletter_subscriber
-- Checked before writing: no foreign keys, views, rules or triggers depend on newsletter_subscriber, and the
-- newsletter_status type is used only by this table. No CASCADE, so Postgres refuses if that ever changes.
DROP TABLE "newsletter_subscriber";--> statement-breakpoint
DROP TYPE "public"."newsletter_status";
