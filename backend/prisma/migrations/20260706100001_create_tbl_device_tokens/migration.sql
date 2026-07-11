-- CreateTable: tbl_device_tokens
CREATE TABLE "tbl_device_tokens" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "token" VARCHAR(512) NOT NULL,
    "platform" VARCHAR(20) NOT NULL,
    "device_id" VARCHAR(255),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,
    "created_by" TEXT,
    "updated_by" TEXT,

    CONSTRAINT "tbl_device_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateIndex: unique token (FCM tokens are globally unique)
CREATE UNIQUE INDEX "tbl_device_tokens_token_key" ON "tbl_device_tokens"("token");

-- CreateIndex: user lookup during dispatch
CREATE INDEX "tbl_device_tokens_user_id_idx" ON "tbl_device_tokens"("user_id");

-- AddForeignKey: user_id → tbl_users
ALTER TABLE "tbl_device_tokens" ADD CONSTRAINT "tbl_device_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "tbl_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
