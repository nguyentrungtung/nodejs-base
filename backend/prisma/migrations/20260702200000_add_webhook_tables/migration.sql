-- CreateTable
CREATE TABLE "tbl_webhook_endpoints" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" VARCHAR(100) NOT NULL,
    "target_url" VARCHAR(2048) NOT NULL,
    "signing_secret" VARCHAR(255) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "field_exclusions" JSONB NOT NULL DEFAULT '[]',
    "created_by" UUID NOT NULL,
    "updated_by" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "tbl_webhook_endpoints_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tbl_webhook_subscriptions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "webhook_id" UUID NOT NULL,
    "event_type" VARCHAR(100) NOT NULL,
    "event_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tbl_webhook_subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tbl_webhook_delivery_attempts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "webhook_id" UUID NOT NULL,
    "event_id" VARCHAR(50) NOT NULL,
    "event_type" VARCHAR(100) NOT NULL,
    "payload_snapshot" JSONB NOT NULL,
    "status" VARCHAR(30) NOT NULL DEFAULT 'pending',
    "http_status_code" INTEGER,
    "response_body" TEXT,
    "attempt_count" INTEGER NOT NULL DEFAULT 0,
    "next_retry_at" TIMESTAMP(3),
    "first_attempted_at" TIMESTAMP(3),
    "last_attempted_at" TIMESTAMP(3),
    "permanently_failed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tbl_webhook_delivery_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tbl_webhook_inbound_channels" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" VARCHAR(100) NOT NULL,
    "slug" VARCHAR(100) NOT NULL,
    "signing_secret" VARCHAR(255) NOT NULL,
    "rate_limit_per_minute" INTEGER NOT NULL DEFAULT 100,
    "ip_allowlist" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by" UUID NOT NULL,
    "updated_by" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "tbl_webhook_inbound_channels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tbl_webhook_inbound_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "channel_id" UUID NOT NULL,
    "source_ip" VARCHAR(45) NOT NULL,
    "event_type" VARCHAR(100) NOT NULL,
    "signature_valid" BOOLEAN NOT NULL,
    "processing_status" VARCHAR(20) NOT NULL,
    "processing_error" TEXT,
    "payload_size" INTEGER NOT NULL,
    "payload_hash" VARCHAR(64) NOT NULL,
    "received_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tbl_webhook_inbound_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tbl_integration_connectors" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "connector_type" VARCHAR(50) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "config" JSONB NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'disconnected',
    "last_error" TEXT,
    "last_connected_at" TIMESTAMP(3),
    "subscribed_events" JSONB NOT NULL DEFAULT '[]',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by" UUID NOT NULL,
    "updated_by" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "tbl_integration_connectors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tbl_webhook_event_catalog" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "event_type" VARCHAR(100) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "module" VARCHAR(50) NOT NULL,
    "description" TEXT NOT NULL,
    "schema_json" JSONB NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tbl_webhook_event_catalog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "tbl_webhook_endpoints_is_active_deleted_at_idx" ON "tbl_webhook_endpoints"("is_active", "deleted_at");

-- CreateIndex
CREATE INDEX "tbl_webhook_endpoints_created_by_idx" ON "tbl_webhook_endpoints"("created_by");

-- CreateIndex
CREATE UNIQUE INDEX "tbl_webhook_subscriptions_webhook_id_event_type_key" ON "tbl_webhook_subscriptions"("webhook_id", "event_type");

-- CreateIndex
CREATE INDEX "tbl_webhook_subscriptions_event_type_idx" ON "tbl_webhook_subscriptions"("event_type");

-- CreateIndex
CREATE INDEX "tbl_webhook_delivery_attempts_webhook_id_status_idx" ON "tbl_webhook_delivery_attempts"("webhook_id", "status");

-- CreateIndex
CREATE INDEX "tbl_webhook_delivery_attempts_webhook_id_created_at_idx" ON "tbl_webhook_delivery_attempts"("webhook_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "tbl_webhook_delivery_attempts_event_id_idx" ON "tbl_webhook_delivery_attempts"("event_id");

-- CreateIndex
CREATE INDEX "tbl_webhook_delivery_attempts_status_next_retry_at_idx" ON "tbl_webhook_delivery_attempts"("status", "next_retry_at");

-- CreateIndex
CREATE UNIQUE INDEX "tbl_webhook_inbound_channels_slug_key" ON "tbl_webhook_inbound_channels"("slug");

-- CreateIndex
CREATE INDEX "tbl_webhook_inbound_channels_slug_deleted_at_idx" ON "tbl_webhook_inbound_channels"("slug", "deleted_at");

-- CreateIndex
CREATE INDEX "tbl_webhook_inbound_logs_channel_id_received_at_idx" ON "tbl_webhook_inbound_logs"("channel_id", "received_at" DESC);

-- CreateIndex
CREATE INDEX "tbl_webhook_inbound_logs_channel_id_payload_hash_received_at_idx" ON "tbl_webhook_inbound_logs"("channel_id", "payload_hash", "received_at");

-- CreateIndex
CREATE INDEX "tbl_integration_connectors_connector_type_deleted_at_idx" ON "tbl_integration_connectors"("connector_type", "deleted_at");

-- CreateIndex
CREATE INDEX "tbl_integration_connectors_status_idx" ON "tbl_integration_connectors"("status");

-- CreateIndex
CREATE UNIQUE INDEX "tbl_webhook_event_catalog_event_type_key" ON "tbl_webhook_event_catalog"("event_type");

-- AddForeignKey
ALTER TABLE "tbl_webhook_endpoints" ADD CONSTRAINT "tbl_webhook_endpoints_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "tbl_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tbl_webhook_endpoints" ADD CONSTRAINT "tbl_webhook_endpoints_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "tbl_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tbl_webhook_subscriptions" ADD CONSTRAINT "tbl_webhook_subscriptions_webhook_id_fkey" FOREIGN KEY ("webhook_id") REFERENCES "tbl_webhook_endpoints"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tbl_webhook_delivery_attempts" ADD CONSTRAINT "tbl_webhook_delivery_attempts_webhook_id_fkey" FOREIGN KEY ("webhook_id") REFERENCES "tbl_webhook_endpoints"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tbl_webhook_inbound_channels" ADD CONSTRAINT "tbl_webhook_inbound_channels_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "tbl_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tbl_webhook_inbound_channels" ADD CONSTRAINT "tbl_webhook_inbound_channels_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "tbl_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tbl_webhook_inbound_logs" ADD CONSTRAINT "tbl_webhook_inbound_logs_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "tbl_webhook_inbound_channels"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tbl_integration_connectors" ADD CONSTRAINT "tbl_integration_connectors_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "tbl_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tbl_integration_connectors" ADD CONSTRAINT "tbl_integration_connectors_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "tbl_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
