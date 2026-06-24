-- CreateTable
CREATE TABLE "tbl_users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "first_name" TEXT NOT NULL,
    "last_name" TEXT NOT NULL,
    "display_name" TEXT,
    "avatar_file_id" TEXT,
    "locale" TEXT NOT NULL DEFAULT 'en',
    "timezone" TEXT NOT NULL DEFAULT 'UTC',
    "status" TEXT NOT NULL DEFAULT 'active',
    "email_verified" BOOLEAN NOT NULL DEFAULT false,
    "last_login_at" TIMESTAMPTZ,
    "deleted_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,
    "created_by" TEXT,
    "updated_by" TEXT,

    CONSTRAINT "tbl_users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tbl_roles" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_system" BOOLEAN NOT NULL DEFAULT false,
    "deleted_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,
    "created_by" TEXT,
    "updated_by" TEXT,

    CONSTRAINT "tbl_roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tbl_permissions" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tbl_permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tbl_role_permissions" (
    "role_id" TEXT NOT NULL,
    "permission_id" TEXT NOT NULL,

    CONSTRAINT "tbl_role_permissions_pkey" PRIMARY KEY ("role_id","permission_id")
);

-- CreateTable
CREATE TABLE "tbl_user_roles" (
    "user_id" TEXT NOT NULL,
    "role_id" TEXT NOT NULL,
    "assigned_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "assigned_by" TEXT,

    CONSTRAINT "tbl_user_roles_pkey" PRIMARY KEY ("user_id","role_id")
);

-- CreateTable
CREATE TABLE "tbl_refresh_tokens" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "device_info" TEXT,
    "ip_address" TEXT,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "revoked_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tbl_refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tbl_password_resets" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "used_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tbl_password_resets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tbl_email_verifications" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "verified_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tbl_email_verifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tbl_settings" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "type" TEXT NOT NULL,
    "group" TEXT NOT NULL,
    "is_public" BOOLEAN NOT NULL DEFAULT false,
    "description" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,
    "updated_by" TEXT,

    CONSTRAINT "tbl_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tbl_files" (
    "id" TEXT NOT NULL,
    "original_name" TEXT NOT NULL,
    "storage_path" TEXT NOT NULL,
    "public_url" TEXT,
    "mime_type" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "provider" TEXT NOT NULL,
    "uploaded_by" TEXT NOT NULL,
    "deleted_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "tbl_files_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tbl_audit_logs" (
    "id" TEXT NOT NULL,
    "actor_id" TEXT,
    "actor_email" TEXT,
    "action" TEXT NOT NULL,
    "entity_type" TEXT,
    "entity_id" TEXT,
    "before" JSONB,
    "after" JSONB,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "correlation_id" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tbl_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tbl_notifications" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "payload" JSONB,
    "channel" TEXT NOT NULL,
    "read_at" TIMESTAMPTZ,
    "sent_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tbl_notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tbl_notification_preferences" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "tbl_notification_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tbl_users_email_key" ON "tbl_users"("email");

-- CreateIndex
CREATE INDEX "tbl_users_email_idx" ON "tbl_users"("email");

-- CreateIndex
CREATE INDEX "tbl_users_status_idx" ON "tbl_users"("status");

-- CreateIndex
CREATE INDEX "tbl_users_deleted_at_idx" ON "tbl_users"("deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "tbl_roles_code_key" ON "tbl_roles"("code");

-- CreateIndex
CREATE INDEX "tbl_roles_code_idx" ON "tbl_roles"("code");

-- CreateIndex
CREATE UNIQUE INDEX "tbl_permissions_code_key" ON "tbl_permissions"("code");

-- CreateIndex
CREATE INDEX "tbl_permissions_module_idx" ON "tbl_permissions"("module");

-- CreateIndex
CREATE INDEX "tbl_role_permissions_role_id_idx" ON "tbl_role_permissions"("role_id");

-- CreateIndex
CREATE INDEX "tbl_role_permissions_permission_id_idx" ON "tbl_role_permissions"("permission_id");

-- CreateIndex
CREATE INDEX "tbl_user_roles_user_id_idx" ON "tbl_user_roles"("user_id");

-- CreateIndex
CREATE INDEX "tbl_user_roles_role_id_idx" ON "tbl_user_roles"("role_id");

-- CreateIndex
CREATE UNIQUE INDEX "tbl_refresh_tokens_token_hash_key" ON "tbl_refresh_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "tbl_refresh_tokens_user_id_idx" ON "tbl_refresh_tokens"("user_id");

-- CreateIndex
CREATE INDEX "tbl_refresh_tokens_token_hash_idx" ON "tbl_refresh_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "tbl_refresh_tokens_expires_at_idx" ON "tbl_refresh_tokens"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "tbl_password_resets_token_hash_key" ON "tbl_password_resets"("token_hash");

-- CreateIndex
CREATE INDEX "tbl_password_resets_user_id_idx" ON "tbl_password_resets"("user_id");

-- CreateIndex
CREATE INDEX "tbl_password_resets_token_hash_idx" ON "tbl_password_resets"("token_hash");

-- CreateIndex
CREATE UNIQUE INDEX "tbl_email_verifications_token_hash_key" ON "tbl_email_verifications"("token_hash");

-- CreateIndex
CREATE INDEX "tbl_email_verifications_user_id_idx" ON "tbl_email_verifications"("user_id");

-- CreateIndex
CREATE INDEX "tbl_email_verifications_token_hash_idx" ON "tbl_email_verifications"("token_hash");

-- CreateIndex
CREATE UNIQUE INDEX "tbl_settings_key_key" ON "tbl_settings"("key");

-- CreateIndex
CREATE INDEX "tbl_settings_group_idx" ON "tbl_settings"("group");

-- CreateIndex
CREATE INDEX "tbl_settings_is_public_idx" ON "tbl_settings"("is_public");

-- CreateIndex
CREATE INDEX "tbl_files_uploaded_by_idx" ON "tbl_files"("uploaded_by");

-- CreateIndex
CREATE INDEX "tbl_files_mime_type_idx" ON "tbl_files"("mime_type");

-- CreateIndex
CREATE INDEX "tbl_audit_logs_actor_id_idx" ON "tbl_audit_logs"("actor_id");

-- CreateIndex
CREATE INDEX "tbl_audit_logs_entity_type_entity_id_idx" ON "tbl_audit_logs"("entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "tbl_audit_logs_action_idx" ON "tbl_audit_logs"("action");

-- CreateIndex
CREATE INDEX "tbl_audit_logs_created_at_idx" ON "tbl_audit_logs"("created_at");

-- CreateIndex
CREATE INDEX "tbl_notifications_user_id_idx" ON "tbl_notifications"("user_id");

-- CreateIndex
CREATE INDEX "tbl_notifications_read_at_idx" ON "tbl_notifications"("read_at");

-- CreateIndex
CREATE INDEX "tbl_notifications_created_at_idx" ON "tbl_notifications"("created_at");

-- CreateIndex
CREATE INDEX "tbl_notification_preferences_user_id_idx" ON "tbl_notification_preferences"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "tbl_notification_preferences_user_id_channel_type_key" ON "tbl_notification_preferences"("user_id", "channel", "type");

-- AddForeignKey
ALTER TABLE "tbl_users" ADD CONSTRAINT "tbl_users_avatar_file_id_fkey" FOREIGN KEY ("avatar_file_id") REFERENCES "tbl_files"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tbl_role_permissions" ADD CONSTRAINT "tbl_role_permissions_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "tbl_roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tbl_role_permissions" ADD CONSTRAINT "tbl_role_permissions_permission_id_fkey" FOREIGN KEY ("permission_id") REFERENCES "tbl_permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tbl_user_roles" ADD CONSTRAINT "tbl_user_roles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "tbl_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tbl_user_roles" ADD CONSTRAINT "tbl_user_roles_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "tbl_roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tbl_refresh_tokens" ADD CONSTRAINT "tbl_refresh_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "tbl_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tbl_password_resets" ADD CONSTRAINT "tbl_password_resets_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "tbl_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tbl_email_verifications" ADD CONSTRAINT "tbl_email_verifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "tbl_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tbl_files" ADD CONSTRAINT "tbl_files_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "tbl_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tbl_audit_logs" ADD CONSTRAINT "tbl_audit_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "tbl_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tbl_notifications" ADD CONSTRAINT "tbl_notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "tbl_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tbl_notification_preferences" ADD CONSTRAINT "tbl_notification_preferences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "tbl_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
