ALTER TABLE "result_case" ALTER COLUMN "technique_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "result_case" ADD COLUMN "poster_media_id" uuid;