-- Add mandatory P9 columns (updated_at, created_by, updated_by) to tbl_oauth_providers

ALTER TABLE "tbl_oauth_providers"
  ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS "created_by" TEXT,
  ADD COLUMN IF NOT EXISTS "updated_by" TEXT;
