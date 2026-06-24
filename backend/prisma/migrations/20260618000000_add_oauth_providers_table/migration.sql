-- AlterTable: make password_hash nullable for OAuth-only users
ALTER TABLE "tbl_users" ALTER COLUMN "password_hash" DROP NOT NULL;

-- CreateTable: OAuth provider links
CREATE TABLE "tbl_oauth_providers" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "provider" VARCHAR NOT NULL,
    "provider_id" VARCHAR NOT NULL,
    "access_token" TEXT,
    "refresh_token" TEXT,
    "expires_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tbl_oauth_providers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tbl_oauth_providers_provider_provider_id_key" ON "tbl_oauth_providers"("provider", "provider_id");

-- CreateIndex
CREATE INDEX "tbl_oauth_providers_user_id_idx" ON "tbl_oauth_providers"("user_id");

-- CreateIndex
CREATE INDEX "tbl_oauth_providers_provider_provider_id_idx" ON "tbl_oauth_providers"("provider", "provider_id");

-- AddForeignKey
ALTER TABLE "tbl_oauth_providers" ADD CONSTRAINT "tbl_oauth_providers_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "tbl_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
