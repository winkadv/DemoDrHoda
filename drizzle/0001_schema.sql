CREATE TYPE "public"."locale" AS ENUM('ar', 'en');--> statement-breakpoint
CREATE TYPE "public"."publish_status" AS ENUM('draft', 'in_review', 'scheduled', 'published', 'archived');--> statement-breakpoint
CREATE TYPE "public"."admin_locale" AS ENUM('ar', 'en');--> statement-breakpoint
CREATE TYPE "public"."chronic_suitability" AS ENUM('after_assessment', 'suitable');--> statement-breakpoint
CREATE TYPE "public"."technique_relation_kind" AS ENUM('builds_on', 'sibling');--> statement-breakpoint
CREATE TYPE "public"."booking_source" AS ENUM('overlay', 'book_page', 'quiz');--> statement-breakpoint
CREATE TYPE "public"."booking_status" AS ENUM('new', 'contacted', 'confirmed', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."credential_type" AS ENUM('degree', 'license', 'membership', 'award', 'publication', 'media');--> statement-breakpoint
CREATE TYPE "public"."nav_location" AS ENUM('header', 'mobile', 'footer_techniques', 'footer_explore', 'footer_legal');--> statement-breakpoint
CREATE TYPE "public"."nav_target" AS ENUM('entity', 'path', 'anchor');--> statement-breakpoint
CREATE TYPE "public"."section_type" AS ENUM('hero', 'creds', 'about', 'philosophy', 'difference', 'shot', 'index', 'compare', 'quiz', 'process', 'results', 'clinics', 'journal', 'faq', 'closing', 'footer');--> statement-breakpoint
CREATE TYPE "public"."quiz_match" AS ENUM('all', 'any');--> statement-breakpoint
CREATE TYPE "public"."consent_scope" AS ENUM('photo', 'video', 'testimonial');--> statement-breakpoint
CREATE TYPE "public"."faq_primary_page" AS ENUM('hub', 'technique', 'clinic', 'own');--> statement-breakpoint
CREATE TYPE "public"."video_provider" AS ENUM('youtube', 'upload');--> statement-breakpoint
CREATE TYPE "public"."media_bucket" AS ENUM('public', 'private');--> statement-breakpoint
CREATE TYPE "public"."newsletter_status" AS ENUM('pending', 'confirmed', 'unsubscribed');--> statement-breakpoint
CREATE TABLE "audit_log" (
	"id" uuid PRIMARY KEY NOT NULL,
	"actor_id" text,
	"action" text NOT NULL,
	"entity_type" text NOT NULL,
	"entity_id" text,
	"locale" text,
	"diff" jsonb,
	"ip_hash" text,
	"user_agent" text,
	"request_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "permission" (
	"key" text PRIMARY KEY NOT NULL,
	"clinic_scoped" boolean NOT NULL
);
--> statement-breakpoint
CREATE TABLE "role" (
	"id" uuid PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"name" jsonb NOT NULL,
	"description" jsonb,
	"is_system" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	"archived_by" text,
	CONSTRAINT "role_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "role_permission" (
	"role_id" uuid NOT NULL,
	"permission_key" text NOT NULL,
	CONSTRAINT "role_permission_role_id_permission_key_pk" PRIMARY KEY("role_id","permission_key")
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"admin_locale" "admin_locale" DEFAULT 'ar' NOT NULL,
	"two_factor_enabled" boolean DEFAULT false NOT NULL,
	"disabled_at" timestamp with time zone,
	"last_login_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "user_role" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"role_id" uuid NOT NULL,
	"clinic_id" uuid,
	"granted_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	"archived_by" text
);
--> statement-breakpoint
CREATE TABLE "clinic" (
	"id" uuid PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"phone_e164" text,
	"whatsapp_e164" text,
	"lat" numeric(9, 6),
	"lng" numeric(9, 6),
	"map_url" text,
	"map_query" text NOT NULL,
	"gbp_url" text,
	"timezone" text DEFAULT 'Africa/Cairo' NOT NULL,
	"status" "publish_status" DEFAULT 'draft' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	"archived_by" text,
	CONSTRAINT "clinic_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "clinic_closure" (
	"id" uuid PRIMARY KEY NOT NULL,
	"clinic_id" uuid NOT NULL,
	"date" date NOT NULL,
	"reason" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	"archived_by" text
);
--> statement-breakpoint
CREATE TABLE "clinic_hours" (
	"id" uuid PRIMARY KEY NOT NULL,
	"clinic_id" uuid NOT NULL,
	"weekday" smallint NOT NULL,
	"opens_at" time NOT NULL,
	"closes_at" time NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	"archived_by" text
);
--> statement-breakpoint
CREATE TABLE "clinic_translation" (
	"id" uuid PRIMARY KEY NOT NULL,
	"clinic_id" uuid NOT NULL,
	"locale" "locale" NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"short_name" text NOT NULL,
	"sub_label" text,
	"description" text NOT NULL,
	"address" text,
	"days_label" text NOT NULL,
	"hours_label" text NOT NULL,
	"meta_title" text,
	"meta_description" text,
	"og_image_id" uuid,
	"canonical_override" text,
	"noindex" boolean DEFAULT false NOT NULL,
	"summary" text,
	"content_updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "technique" (
	"id" uuid PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"brand_name" text NOT NULL,
	"is_core" boolean DEFAULT false NOT NULL,
	"intensity" smallint NOT NULL,
	"body_contouring" boolean DEFAULT false NOT NULL,
	"chronic_conditions" "chronic_suitability" DEFAULT 'after_assessment' NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"hero_media_id" uuid,
	"service_type" text,
	"status" "publish_status" DEFAULT 'draft' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	"archived_by" text,
	CONSTRAINT "technique_key_unique" UNIQUE("key"),
	CONSTRAINT "technique_intensity_range" CHECK ("technique"."intensity" between 1 and 3)
);
--> statement-breakpoint
CREATE TABLE "technique_condition" (
	"technique_id" uuid NOT NULL,
	"condition_key" text NOT NULL,
	CONSTRAINT "technique_condition_technique_id_condition_key_pk" PRIMARY KEY("technique_id","condition_key")
);
--> statement-breakpoint
CREATE TABLE "technique_highlight" (
	"id" uuid PRIMARY KEY NOT NULL,
	"technique_id" uuid NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"title" jsonb NOT NULL,
	"text" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	"archived_by" text
);
--> statement-breakpoint
CREATE TABLE "technique_relation" (
	"technique_id" uuid NOT NULL,
	"related_id" uuid NOT NULL,
	"kind" "technique_relation_kind" NOT NULL,
	CONSTRAINT "technique_relation_technique_id_related_id_kind_pk" PRIMARY KEY("technique_id","related_id","kind")
);
--> statement-breakpoint
CREATE TABLE "technique_translation" (
	"id" uuid PRIMARY KEY NOT NULL,
	"technique_id" uuid NOT NULL,
	"locale" "locale" NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"tag" text NOT NULL,
	"booking_subtitle" text NOT NULL,
	"label" text,
	"lead" text,
	"description" text NOT NULL,
	"bullets" text[] DEFAULT '{}'::text[] NOT NULL,
	"best_suited_for" text NOT NULL,
	"goal" text NOT NULL,
	"body" text,
	"audience_text" text,
	"reviewed_at" timestamp with time zone,
	"reviewed_by" text,
	"meta_title" text,
	"meta_description" text,
	"og_image_id" uuid,
	"canonical_override" text,
	"noindex" boolean DEFAULT false NOT NULL,
	"summary" text,
	"content_updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "technique_slug_not_reserved" CHECK ("technique_translation"."slug" not in ('compare', 'which-elite-suits-me'))
);
--> statement-breakpoint
CREATE TABLE "booking_note" (
	"id" uuid PRIMARY KEY NOT NULL,
	"booking_id" uuid NOT NULL,
	"author_id" text NOT NULL,
	"body_enc" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "booking_request" (
	"id" uuid PRIMARY KEY NOT NULL,
	"ref" text NOT NULL,
	"clinic_id" uuid NOT NULL,
	"technique_key" text NOT NULL,
	"requested_date" date NOT NULL,
	"locale" "locale" NOT NULL,
	"status" "booking_status" DEFAULT 'new' NOT NULL,
	"name_enc" text NOT NULL,
	"phone_enc" text NOT NULL,
	"age_enc" text NOT NULL,
	"conditions_enc" text NOT NULL,
	"phone_bidx" text NOT NULL,
	"consent_at" timestamp with time zone NOT NULL,
	"consent_version" text NOT NULL,
	"source" "booking_source" DEFAULT 'overlay' NOT NULL,
	"utm" jsonb,
	"ip_hash" text,
	"assigned_to" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	"archived_by" text,
	CONSTRAINT "booking_request_ref_unique" UNIQUE("ref")
);
--> statement-breakpoint
CREATE TABLE "booking_status_event" (
	"id" uuid PRIMARY KEY NOT NULL,
	"booking_id" uuid NOT NULL,
	"from_status" "booking_status",
	"to_status" "booking_status" NOT NULL,
	"actor_id" text,
	"note_enc" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "health_condition" (
	"id" uuid PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"is_chronic" boolean DEFAULT false NOT NULL,
	"is_pregnancy" boolean DEFAULT false NOT NULL,
	"is_exclusive" boolean DEFAULT false NOT NULL,
	"label" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	"archived_by" text,
	CONSTRAINT "health_condition_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "credential" (
	"id" uuid PRIMARY KEY NOT NULL,
	"person_id" uuid NOT NULL,
	"type" "credential_type" NOT NULL,
	"title" jsonb NOT NULL,
	"issuer" jsonb,
	"year" smallint,
	"url" text,
	"sort" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	"archived_by" text
);
--> statement-breakpoint
CREATE TABLE "nav_item" (
	"id" uuid PRIMARY KEY NOT NULL,
	"location" "nav_location" NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"label" jsonb NOT NULL,
	"target_type" "nav_target" NOT NULL,
	"target_ref" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	"archived_by" text
);
--> statement-breakpoint
CREATE TABLE "person" (
	"id" uuid PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"image_id" uuid,
	"same_as" text[],
	"is_primary" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	"archived_by" text,
	CONSTRAINT "person_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "person_translation" (
	"id" uuid PRIMARY KEY NOT NULL,
	"person_id" uuid NOT NULL,
	"locale" "locale" NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"job_title" text,
	"short_bio" text,
	"bio" text,
	"signature_title" text,
	"meta_title" text,
	"meta_description" text,
	"og_image_id" uuid,
	"canonical_override" text,
	"noindex" boolean DEFAULT false NOT NULL,
	"summary" text,
	"content_updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "redirect" (
	"id" uuid PRIMARY KEY NOT NULL,
	"from_path" text NOT NULL,
	"to_path" text NOT NULL,
	"status" smallint DEFAULT 301 NOT NULL,
	"hits" integer DEFAULT 0 NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	"archived_by" text,
	CONSTRAINT "redirect_from_path_unique" UNIQUE("from_path")
);
--> statement-breakpoint
CREATE TABLE "setting" (
	"key" text PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ui_string" (
	"key" text PRIMARY KEY NOT NULL,
	"ar" text NOT NULL,
	"en" text NOT NULL,
	"description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "page" (
	"id" uuid PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"status" "publish_status" DEFAULT 'draft' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	"archived_by" text,
	CONSTRAINT "page_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "page_section" (
	"id" uuid PRIMARY KEY NOT NULL,
	"page_id" uuid NOT NULL,
	"type" "section_type" NOT NULL,
	"sort" integer NOT NULL,
	"visible" boolean DEFAULT true NOT NULL,
	"content" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	"archived_by" text
);
--> statement-breakpoint
CREATE TABLE "page_translation" (
	"id" uuid PRIMARY KEY NOT NULL,
	"page_id" uuid NOT NULL,
	"locale" "locale" NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"body" jsonb,
	"meta_title" text,
	"meta_description" text,
	"og_image_id" uuid,
	"canonical_override" text,
	"noindex" boolean DEFAULT false NOT NULL,
	"summary" text,
	"content_updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "quiz_option" (
	"id" uuid PRIMARY KEY NOT NULL,
	"question_id" uuid NOT NULL,
	"sort" integer NOT NULL,
	"label" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	"archived_by" text
);
--> statement-breakpoint
CREATE TABLE "quiz_outcome" (
	"id" uuid PRIMARY KEY NOT NULL,
	"technique_id" uuid NOT NULL,
	"promise" jsonb NOT NULL,
	"why" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	"archived_by" text
);
--> statement-breakpoint
CREATE TABLE "quiz_question" (
	"id" uuid PRIMARY KEY NOT NULL,
	"sort" integer NOT NULL,
	"text" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	"archived_by" text
);
--> statement-breakpoint
CREATE TABLE "quiz_rule" (
	"id" uuid PRIMARY KEY NOT NULL,
	"priority" integer NOT NULL,
	"outcome_id" uuid NOT NULL,
	"match" "quiz_match" DEFAULT 'all' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	"archived_by" text
);
--> statement-breakpoint
CREATE TABLE "quiz_rule_condition" (
	"id" uuid PRIMARY KEY NOT NULL,
	"rule_id" uuid NOT NULL,
	"question_id" uuid NOT NULL,
	"option_ids" uuid[] NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "quiz_setting" (
	"key" text PRIMARY KEY DEFAULT 'default' NOT NULL,
	"default_outcome_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "article" (
	"id" uuid PRIMARY KEY NOT NULL,
	"author_id" uuid NOT NULL,
	"reviewer_id" uuid,
	"category_id" uuid NOT NULL,
	"cover_media_id" uuid,
	"featured" boolean DEFAULT false NOT NULL,
	"is_sample" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	"archived_by" text
);
--> statement-breakpoint
CREATE TABLE "article_category" (
	"id" uuid PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	"archived_by" text,
	CONSTRAINT "article_category_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "article_category_translation" (
	"id" uuid PRIMARY KEY NOT NULL,
	"category_id" uuid NOT NULL,
	"locale" "locale" NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"meta_title" text,
	"meta_description" text,
	"og_image_id" uuid,
	"canonical_override" text,
	"noindex" boolean DEFAULT false NOT NULL,
	"summary" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "article_source" (
	"id" uuid PRIMARY KEY NOT NULL,
	"article_id" uuid NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"title" text NOT NULL,
	"publisher" text,
	"url" text NOT NULL,
	"accessed_on" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	"archived_by" text
);
--> statement-breakpoint
CREATE TABLE "article_technique" (
	"article_id" uuid NOT NULL,
	"technique_id" uuid NOT NULL,
	CONSTRAINT "article_technique_article_id_technique_id_pk" PRIMARY KEY("article_id","technique_id")
);
--> statement-breakpoint
CREATE TABLE "article_translation" (
	"id" uuid PRIMARY KEY NOT NULL,
	"article_id" uuid NOT NULL,
	"locale" "locale" NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"excerpt" text,
	"key_takeaways" text[] DEFAULT '{}'::text[] NOT NULL,
	"body" jsonb,
	"body_text" text DEFAULT '' NOT NULL,
	"reading_minutes" integer DEFAULT 1 NOT NULL,
	"status" "publish_status" DEFAULT 'draft' NOT NULL,
	"publish_at" timestamp with time zone,
	"published_at" timestamp with time zone,
	"search" "tsvector" GENERATED ALWAYS AS (case when locale = 'ar'
        then to_tsvector('arabic'::regconfig, translate(coalesce(title, '') || ' ' || coalesce(body_text, ''), 'أإآةى', 'اااهي'))
        else to_tsvector('english'::regconfig, coalesce(title, '') || ' ' || coalesce(body_text, '')) end) STORED,
	"meta_title" text,
	"meta_description" text,
	"og_image_id" uuid,
	"canonical_override" text,
	"noindex" boolean DEFAULT false NOT NULL,
	"summary" text,
	"content_updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "consent_record" (
	"id" uuid PRIMARY KEY NOT NULL,
	"subject_label" text NOT NULL,
	"scope" "consent_scope" NOT NULL,
	"signed_on" date NOT NULL,
	"expires_on" date,
	"document_media_id" uuid,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	"archived_by" text
);
--> statement-breakpoint
CREATE TABLE "faq" (
	"id" uuid PRIMARY KEY NOT NULL,
	"category_id" uuid,
	"technique_id" uuid,
	"clinic_id" uuid,
	"sort" integer DEFAULT 0 NOT NULL,
	"show_on_home" boolean DEFAULT false NOT NULL,
	"has_page" boolean DEFAULT false NOT NULL,
	"primary_page" "faq_primary_page" DEFAULT 'hub' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	"archived_by" text
);
--> statement-breakpoint
CREATE TABLE "faq_category" (
	"id" uuid PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"name" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	"archived_by" text,
	CONSTRAINT "faq_category_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "faq_translation" (
	"id" uuid PRIMARY KEY NOT NULL,
	"faq_id" uuid NOT NULL,
	"locale" "locale" NOT NULL,
	"slug" text NOT NULL,
	"question" text NOT NULL,
	"short_answer" text NOT NULL,
	"long_answer" jsonb,
	"status" "publish_status" DEFAULT 'draft' NOT NULL,
	"meta_title" text,
	"meta_description" text,
	"og_image_id" uuid,
	"canonical_override" text,
	"noindex" boolean DEFAULT false NOT NULL,
	"summary" text,
	"content_updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "process_step" (
	"id" uuid PRIMARY KEY NOT NULL,
	"sort" integer NOT NULL,
	"media_id" uuid,
	"object_position" text,
	"number_label" jsonb NOT NULL,
	"title" jsonb NOT NULL,
	"body" jsonb NOT NULL,
	"bullets" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	"archived_by" text
);
--> statement-breakpoint
CREATE TABLE "result_case" (
	"id" uuid PRIMARY KEY NOT NULL,
	"technique_id" uuid NOT NULL,
	"before_media_id" uuid,
	"after_media_id" uuid,
	"consent_record_id" uuid,
	"sort" integer DEFAULT 0 NOT NULL,
	"status" "publish_status" DEFAULT 'draft' NOT NULL,
	"is_sample" boolean DEFAULT false NOT NULL,
	"caption" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	"archived_by" text
);
--> statement-breakpoint
CREATE TABLE "testimonial" (
	"id" uuid PRIMARY KEY NOT NULL,
	"technique_id" uuid,
	"clinic_id" uuid,
	"consent_record_id" uuid,
	"sort" integer DEFAULT 0 NOT NULL,
	"show_on_home" boolean DEFAULT false NOT NULL,
	"status" "publish_status" DEFAULT 'draft' NOT NULL,
	"is_sample" boolean DEFAULT false NOT NULL,
	"quote" jsonb NOT NULL,
	"display_name" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	"archived_by" text
);
--> statement-breakpoint
CREATE TABLE "video" (
	"id" uuid PRIMARY KEY NOT NULL,
	"provider" "video_provider" NOT NULL,
	"url_or_media_id" text NOT NULL,
	"duration_seconds" integer,
	"thumbnail_media_id" uuid,
	"upload_date" date,
	"technique_id" uuid,
	"consent_record_id" uuid,
	"title" jsonb NOT NULL,
	"description" jsonb,
	"transcript" jsonb,
	"status" "publish_status" DEFAULT 'draft' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	"archived_by" text
);
--> statement-breakpoint
CREATE TABLE "media" (
	"id" uuid PRIMARY KEY NOT NULL,
	"r2_key" text NOT NULL,
	"bucket" "media_bucket" DEFAULT 'public' NOT NULL,
	"mime" text NOT NULL,
	"bytes" integer NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"blur_data_url" text,
	"focal_x" real,
	"focal_y" real,
	"is_patient_photo" boolean DEFAULT false NOT NULL,
	"consent_record_id" uuid,
	"checksum" text NOT NULL,
	"uploaded_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	"archived_by" text,
	CONSTRAINT "media_r2_key_unique" UNIQUE("r2_key")
);
--> statement-breakpoint
CREATE TABLE "media_translation" (
	"id" uuid PRIMARY KEY NOT NULL,
	"media_id" uuid NOT NULL,
	"locale" "locale" NOT NULL,
	"alt" text DEFAULT '' NOT NULL,
	"caption" text,
	"credit" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "media_usage" (
	"media_id" uuid NOT NULL,
	"entity_type" text NOT NULL,
	"entity_id" text NOT NULL,
	CONSTRAINT "media_usage_media_id_entity_type_entity_id_pk" PRIMARY KEY("media_id","entity_type","entity_id")
);
--> statement-breakpoint
CREATE TABLE "revision" (
	"id" uuid PRIMARY KEY NOT NULL,
	"entity_type" text NOT NULL,
	"entity_id" text NOT NULL,
	"locale" text,
	"snapshot" jsonb NOT NULL,
	"author_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "newsletter_subscriber" (
	"id" uuid PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"locale" "locale" NOT NULL,
	"status" "newsletter_status" DEFAULT 'pending' NOT NULL,
	"token_hash" text,
	"source" text,
	"ip_hash" text,
	"confirmed_at" timestamp with time zone,
	"unsubscribed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "newsletter_subscriber_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "role_permission" ADD CONSTRAINT "role_permission_role_id_role_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."role"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "role_permission" ADD CONSTRAINT "role_permission_permission_key_permission_key_fk" FOREIGN KEY ("permission_key") REFERENCES "public"."permission"("key") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_role" ADD CONSTRAINT "user_role_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_role" ADD CONSTRAINT "user_role_role_id_role_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."role"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_role" ADD CONSTRAINT "user_role_clinic_id_clinic_id_fk" FOREIGN KEY ("clinic_id") REFERENCES "public"."clinic"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clinic_closure" ADD CONSTRAINT "clinic_closure_clinic_id_clinic_id_fk" FOREIGN KEY ("clinic_id") REFERENCES "public"."clinic"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clinic_hours" ADD CONSTRAINT "clinic_hours_clinic_id_clinic_id_fk" FOREIGN KEY ("clinic_id") REFERENCES "public"."clinic"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clinic_translation" ADD CONSTRAINT "clinic_translation_clinic_id_clinic_id_fk" FOREIGN KEY ("clinic_id") REFERENCES "public"."clinic"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "technique_condition" ADD CONSTRAINT "technique_condition_technique_id_technique_id_fk" FOREIGN KEY ("technique_id") REFERENCES "public"."technique"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "technique_highlight" ADD CONSTRAINT "technique_highlight_technique_id_technique_id_fk" FOREIGN KEY ("technique_id") REFERENCES "public"."technique"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "technique_relation" ADD CONSTRAINT "technique_relation_technique_id_technique_id_fk" FOREIGN KEY ("technique_id") REFERENCES "public"."technique"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "technique_relation" ADD CONSTRAINT "technique_relation_related_id_technique_id_fk" FOREIGN KEY ("related_id") REFERENCES "public"."technique"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "technique_translation" ADD CONSTRAINT "technique_translation_technique_id_technique_id_fk" FOREIGN KEY ("technique_id") REFERENCES "public"."technique"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking_note" ADD CONSTRAINT "booking_note_booking_id_booking_request_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."booking_request"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking_request" ADD CONSTRAINT "booking_request_clinic_id_clinic_id_fk" FOREIGN KEY ("clinic_id") REFERENCES "public"."clinic"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking_status_event" ADD CONSTRAINT "booking_status_event_booking_id_booking_request_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."booking_request"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "credential" ADD CONSTRAINT "credential_person_id_person_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."person"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "person_translation" ADD CONSTRAINT "person_translation_person_id_person_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."person"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "page_section" ADD CONSTRAINT "page_section_page_id_page_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."page"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "page_translation" ADD CONSTRAINT "page_translation_page_id_page_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."page"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quiz_option" ADD CONSTRAINT "quiz_option_question_id_quiz_question_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."quiz_question"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quiz_outcome" ADD CONSTRAINT "quiz_outcome_technique_id_technique_id_fk" FOREIGN KEY ("technique_id") REFERENCES "public"."technique"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quiz_rule" ADD CONSTRAINT "quiz_rule_outcome_id_quiz_outcome_id_fk" FOREIGN KEY ("outcome_id") REFERENCES "public"."quiz_outcome"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quiz_rule_condition" ADD CONSTRAINT "quiz_rule_condition_rule_id_quiz_rule_id_fk" FOREIGN KEY ("rule_id") REFERENCES "public"."quiz_rule"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quiz_rule_condition" ADD CONSTRAINT "quiz_rule_condition_question_id_quiz_question_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."quiz_question"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quiz_setting" ADD CONSTRAINT "quiz_setting_default_outcome_id_quiz_outcome_id_fk" FOREIGN KEY ("default_outcome_id") REFERENCES "public"."quiz_outcome"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "article" ADD CONSTRAINT "article_author_id_person_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."person"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "article" ADD CONSTRAINT "article_reviewer_id_person_id_fk" FOREIGN KEY ("reviewer_id") REFERENCES "public"."person"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "article" ADD CONSTRAINT "article_category_id_article_category_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."article_category"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "article_category_translation" ADD CONSTRAINT "article_category_translation_category_id_article_category_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."article_category"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "article_source" ADD CONSTRAINT "article_source_article_id_article_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."article"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "article_technique" ADD CONSTRAINT "article_technique_article_id_article_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."article"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "article_technique" ADD CONSTRAINT "article_technique_technique_id_technique_id_fk" FOREIGN KEY ("technique_id") REFERENCES "public"."technique"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "article_translation" ADD CONSTRAINT "article_translation_article_id_article_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."article"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "faq" ADD CONSTRAINT "faq_category_id_faq_category_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."faq_category"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "faq" ADD CONSTRAINT "faq_technique_id_technique_id_fk" FOREIGN KEY ("technique_id") REFERENCES "public"."technique"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "faq" ADD CONSTRAINT "faq_clinic_id_clinic_id_fk" FOREIGN KEY ("clinic_id") REFERENCES "public"."clinic"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "faq_translation" ADD CONSTRAINT "faq_translation_faq_id_faq_id_fk" FOREIGN KEY ("faq_id") REFERENCES "public"."faq"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "result_case" ADD CONSTRAINT "result_case_technique_id_technique_id_fk" FOREIGN KEY ("technique_id") REFERENCES "public"."technique"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "result_case" ADD CONSTRAINT "result_case_consent_record_id_consent_record_id_fk" FOREIGN KEY ("consent_record_id") REFERENCES "public"."consent_record"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "testimonial" ADD CONSTRAINT "testimonial_technique_id_technique_id_fk" FOREIGN KEY ("technique_id") REFERENCES "public"."technique"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "testimonial" ADD CONSTRAINT "testimonial_clinic_id_clinic_id_fk" FOREIGN KEY ("clinic_id") REFERENCES "public"."clinic"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "testimonial" ADD CONSTRAINT "testimonial_consent_record_id_consent_record_id_fk" FOREIGN KEY ("consent_record_id") REFERENCES "public"."consent_record"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "video" ADD CONSTRAINT "video_technique_id_technique_id_fk" FOREIGN KEY ("technique_id") REFERENCES "public"."technique"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "video" ADD CONSTRAINT "video_consent_record_id_consent_record_id_fk" FOREIGN KEY ("consent_record_id") REFERENCES "public"."consent_record"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media_translation" ADD CONSTRAINT "media_translation_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media_usage" ADD CONSTRAINT "media_usage_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "audit_entity_idx" ON "audit_log" USING btree ("entity_type","entity_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "audit_actor_idx" ON "audit_log" USING btree ("actor_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "audit_created_brin" ON "audit_log" USING brin ("created_at");--> statement-breakpoint
CREATE INDEX "user_role_user_idx" ON "user_role" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "user_role_clinic_idx" ON "user_role" USING btree ("clinic_id");--> statement-breakpoint
CREATE UNIQUE INDEX "user_role_unique" ON "user_role" USING btree ("user_id","role_id",coalesce("clinic_id", '00000000-0000-0000-0000-000000000000'::uuid));--> statement-breakpoint
CREATE INDEX "clinic_closure_idx" ON "clinic_closure" USING btree ("clinic_id","date");--> statement-breakpoint
CREATE INDEX "clinic_hours_clinic_idx" ON "clinic_hours" USING btree ("clinic_id","weekday");--> statement-breakpoint
CREATE UNIQUE INDEX "clinic_tr_entity_locale" ON "clinic_translation" USING btree ("clinic_id","locale");--> statement-breakpoint
CREATE UNIQUE INDEX "clinic_tr_locale_slug" ON "clinic_translation" USING btree ("locale","slug");--> statement-breakpoint
CREATE UNIQUE INDEX "technique_tr_entity_locale" ON "technique_translation" USING btree ("technique_id","locale");--> statement-breakpoint
CREATE UNIQUE INDEX "technique_tr_locale_slug" ON "technique_translation" USING btree ("locale","slug");--> statement-breakpoint
CREATE INDEX "booking_note_idx" ON "booking_note" USING btree ("booking_id","created_at");--> statement-breakpoint
CREATE INDEX "booking_clinic_date_idx" ON "booking_request" USING btree ("clinic_id","requested_date");--> statement-breakpoint
CREATE INDEX "booking_status_created_idx" ON "booking_request" USING btree ("status","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "booking_phone_bidx_idx" ON "booking_request" USING btree ("phone_bidx");--> statement-breakpoint
CREATE INDEX "booking_assignee_idx" ON "booking_request" USING btree ("assigned_to","status");--> statement-breakpoint
CREATE INDEX "booking_event_idx" ON "booking_status_event" USING btree ("booking_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "person_tr_entity_locale" ON "person_translation" USING btree ("person_id","locale");--> statement-breakpoint
CREATE UNIQUE INDEX "person_tr_locale_slug" ON "person_translation" USING btree ("locale","slug");--> statement-breakpoint
CREATE INDEX "page_section_order" ON "page_section" USING btree ("page_id","sort");--> statement-breakpoint
CREATE UNIQUE INDEX "page_tr_entity_locale" ON "page_translation" USING btree ("page_id","locale");--> statement-breakpoint
CREATE UNIQUE INDEX "page_tr_locale_slug" ON "page_translation" USING btree ("locale","slug");--> statement-breakpoint
CREATE INDEX "quiz_option_question_idx" ON "quiz_option" USING btree ("question_id","sort");--> statement-breakpoint
CREATE INDEX "article_category_idx" ON "article" USING btree ("category_id");--> statement-breakpoint
CREATE UNIQUE INDEX "article_cat_tr_entity_locale" ON "article_category_translation" USING btree ("category_id","locale");--> statement-breakpoint
CREATE UNIQUE INDEX "article_cat_tr_locale_slug" ON "article_category_translation" USING btree ("locale","slug");--> statement-breakpoint
CREATE UNIQUE INDEX "article_tr_entity_locale" ON "article_translation" USING btree ("article_id","locale");--> statement-breakpoint
CREATE UNIQUE INDEX "article_tr_locale_slug" ON "article_translation" USING btree ("locale","slug");--> statement-breakpoint
CREATE INDEX "article_tr_published_idx" ON "article_translation" USING btree ("locale","published_at" DESC NULLS LAST) WHERE "article_translation"."status" = 'published';--> statement-breakpoint
CREATE INDEX "article_tr_search_idx" ON "article_translation" USING gin ("search");--> statement-breakpoint
CREATE INDEX "article_tr_title_trgm" ON "article_translation" USING gin ("title" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "faq_category_idx" ON "faq" USING btree ("category_id","sort");--> statement-breakpoint
CREATE INDEX "faq_technique_idx" ON "faq" USING btree ("technique_id");--> statement-breakpoint
CREATE INDEX "faq_clinic_idx" ON "faq" USING btree ("clinic_id");--> statement-breakpoint
CREATE UNIQUE INDEX "faq_tr_entity_locale" ON "faq_translation" USING btree ("faq_id","locale");--> statement-breakpoint
CREATE UNIQUE INDEX "faq_tr_locale_slug" ON "faq_translation" USING btree ("locale","slug");--> statement-breakpoint
CREATE UNIQUE INDEX "media_checksum_unique" ON "media" USING btree ("checksum");--> statement-breakpoint
CREATE UNIQUE INDEX "media_tr_entity_locale" ON "media_translation" USING btree ("media_id","locale");--> statement-breakpoint
CREATE INDEX "revision_entity_idx" ON "revision" USING btree ("entity_type","entity_id","created_at" DESC NULLS LAST);