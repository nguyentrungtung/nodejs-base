-- AlterTable: tbl_notifications — add deduplication_key column and composite index
ALTER TABLE "tbl_notifications" ADD COLUMN "deduplication_key" VARCHAR(255);

-- CreateIndex: composite index for dedup lookup performance
CREATE INDEX "tbl_notifications_user_id_type_deduplication_key_channel_cr_idx" ON "tbl_notifications"("user_id", "type", "deduplication_key", "channel", "created_at");
