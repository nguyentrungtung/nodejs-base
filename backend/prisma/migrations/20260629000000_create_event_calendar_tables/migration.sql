-- CreateTable
CREATE TABLE "tbl_events" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "color_tag" VARCHAR(20) NOT NULL,
    "event_date" DATE NOT NULL,
    "time_of_day" VARCHAR(5),
    "description" VARCHAR(500),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "tbl_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tbl_event_notification_settings" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "advance_days" INTEGER NOT NULL DEFAULT 3,
    "is_enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "tbl_event_notification_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tbl_event_notifications" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "event_id" TEXT NOT NULL,
    "trigger_type" VARCHAR(10) NOT NULL,
    "status" VARCHAR(15) NOT NULL DEFAULT 'pending',
    "triggered_at" TIMESTAMPTZ NOT NULL,
    "dismissed_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tbl_event_notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "tbl_events_user_id_event_date_idx" ON "tbl_events"("user_id", "event_date");

-- CreateIndex
CREATE INDEX "tbl_events_user_id_deleted_at_idx" ON "tbl_events"("user_id", "deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "tbl_event_notification_settings_user_id_key" ON "tbl_event_notification_settings"("user_id");

-- CreateIndex
CREATE INDEX "tbl_event_notifications_user_id_status_idx" ON "tbl_event_notifications"("user_id", "status");

-- CreateIndex
CREATE INDEX "tbl_event_notifications_event_id_idx" ON "tbl_event_notifications"("event_id");

-- CreateIndex
CREATE UNIQUE INDEX "tbl_event_notifications_event_id_user_id_trigger_type_key" ON "tbl_event_notifications"("event_id", "user_id", "trigger_type");

-- AddForeignKey
ALTER TABLE "tbl_events" ADD CONSTRAINT "tbl_events_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "tbl_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tbl_event_notification_settings" ADD CONSTRAINT "tbl_event_notification_settings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "tbl_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tbl_event_notifications" ADD CONSTRAINT "tbl_event_notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "tbl_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tbl_event_notifications" ADD CONSTRAINT "tbl_event_notifications_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "tbl_events"("id") ON DELETE CASCADE ON UPDATE CASCADE;
