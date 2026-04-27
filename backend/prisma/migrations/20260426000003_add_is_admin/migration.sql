ALTER TABLE "users" ADD COLUMN "is_admin" BOOLEAN NOT NULL DEFAULT false;
UPDATE "users" SET "is_admin" = true
WHERE nombre ILIKE '%Yuri%' OR nombre ILIKE '%Juanca%';
