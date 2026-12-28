-- The link under the results no longer mentions videos. Only the original texts change; dashboard edits are kept.
UPDATE "page_section" SET "content" = jsonb_set("content", '{allLink,ar}', '"استكشف كل النتائج"') WHERE "type" = 'results' AND "content"->'allLink'->>'ar' = 'شوف كل النتائج والفيديوهات';--> statement-breakpoint
UPDATE "page_section" SET "content" = jsonb_set("content", '{allLink,en}', '"Explore all results"') WHERE "type" = 'results' AND "content"->'allLink'->>'en' = 'See all results and videos';
