-- CreateTable: tbl_broadcast_notifications
CREATE TABLE "tbl_broadcast_notifications" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "channels" TEXT[] NOT NULL,
    "target_scope" VARCHAR(20) NOT NULL,
    "target_role_id" TEXT,
    "type" VARCHAR(100) NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'pending',
    "recipient_count" INTEGER,
    "sent_count" INTEGER NOT NULL DEFAULT 0,
    "started_at" TIMESTAMPTZ,
    "completed_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,
    "created_by" TEXT,
    "updated_by" TEXT,

    CONSTRAINT "tbl_broadcast_notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex: status lookup
CREATE INDEX "tbl_broadcast_notifications_status_idx" ON "tbl_broadcast_notifications"("status");

-- CreateIndex: recent broadcasts
CREATE INDEX "tbl_broadcast_notifications_created_at_idx" ON "tbl_broadcast_notifications"("created_at");
