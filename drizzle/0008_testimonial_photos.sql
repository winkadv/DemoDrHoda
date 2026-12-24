ALTER TABLE "testimonial" ADD COLUMN "before_media_id" uuid;--> statement-breakpoint
ALTER TABLE "testimonial" ADD COLUMN "after_media_id" uuid;--> statement-breakpoint
ALTER TABLE "testimonial" ADD COLUMN "photo_consent_record_id" uuid;--> statement-breakpoint
ALTER TABLE "testimonial" ADD CONSTRAINT "testimonial_photo_consent_record_id_consent_record_id_fk" FOREIGN KEY ("photo_consent_record_id") REFERENCES "public"."consent_record"("id") ON DELETE no action ON UPDATE no action;