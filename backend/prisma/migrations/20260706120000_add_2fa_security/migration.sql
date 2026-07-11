-- Migration: add_2fa_security
-- Adds locked_until to tbl_users and creates TOTP + login-attempt tables

-- 1. Add locked_until column to tbl_users
ALTER TABLE "tbl_users"
  ADD COLUMN "locked_until" TIMESTAMPTZ;

-- 2. TOTP secrets table
CREATE TABLE "tbl_user_totp_secrets" (
  "id"         TEXT         NOT NULL,
  "user_id"    TEXT         NOT NULL,
  "secret"     VARCHAR(500) NOT NULL,
  "enabled"    BOOLEAN      NOT NULL DEFAULT false,
  "enabled_at" TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ  NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ  NOT NULL DEFAULT now(),

  CONSTRAINT "tbl_user_totp_secrets_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "tbl_user_totp_secrets_user_id_key" ON "tbl_user_totp_secrets"("user_id");
CREATE INDEX "tbl_user_totp_secrets_user_id_idx" ON "tbl_user_totp_secrets"("user_id");

ALTER TABLE "tbl_user_totp_secrets"
  ADD CONSTRAINT "tbl_user_totp_secrets_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "tbl_users"("id") ON DELETE CASCADE;

-- 3. TOTP backup codes table
CREATE TABLE "tbl_totp_backup_codes" (
  "id"        TEXT        NOT NULL,
  "totp_id"   TEXT        NOT NULL,
  "user_id"   TEXT        NOT NULL,
  "code_hash" VARCHAR(64) NOT NULL,
  "used_at"   TIMESTAMPTZ,

  CONSTRAINT "tbl_totp_backup_codes_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "tbl_totp_backup_codes_totp_id_idx" ON "tbl_totp_backup_codes"("totp_id");
CREATE INDEX "tbl_totp_backup_codes_user_id_idx" ON "tbl_totp_backup_codes"("user_id");

ALTER TABLE "tbl_totp_backup_codes"
  ADD CONSTRAINT "tbl_totp_backup_codes_totp_id_fkey"
  FOREIGN KEY ("totp_id") REFERENCES "tbl_user_totp_secrets"("id") ON DELETE CASCADE;

-- 4. Login attempts table
CREATE TABLE "tbl_login_attempts" (
  "id"         TEXT        NOT NULL,
  "user_id"    TEXT        NOT NULL,
  "ip_address" VARCHAR(45) NOT NULL,
  "success"    BOOLEAN     NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT "tbl_login_attempts_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "tbl_login_attempts_user_id_created_at_idx" ON "tbl_login_attempts"("user_id", "created_at");

ALTER TABLE "tbl_login_attempts"
  ADD CONSTRAINT "tbl_login_attempts_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "tbl_users"("id") ON DELETE CASCADE;
