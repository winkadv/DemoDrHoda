-- /api/ready checks the applied migration version as the app role (read-only access).
GRANT USAGE ON SCHEMA drizzle TO app_rw;
--> statement-breakpoint
GRANT SELECT ON drizzle.__drizzle_migrations TO app_rw;
