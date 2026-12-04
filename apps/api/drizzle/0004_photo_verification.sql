ALTER TABLE "photos" ADD COLUMN "verified_at" timestamp with time zone;--> statement-breakpoint
-- Verification is now per photo: nobody is verified without a verified photo.
UPDATE "users" SET "verified_at" = NULL WHERE "verified_at" IS NOT NULL;
