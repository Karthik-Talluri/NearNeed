-- Safe additive migration for India-wide Store state and district fields
ALTER TABLE "Store"
  ADD COLUMN IF NOT EXISTS "district" TEXT,
  ADD COLUMN IF NOT EXISTS "state" TEXT;

