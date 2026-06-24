-- AlterTable
ALTER TABLE "tbl_files" ADD COLUMN     "folder_id" TEXT;

-- AlterTable
ALTER TABLE "tbl_oauth_providers" ALTER COLUMN "provider" SET DATA TYPE TEXT,
ALTER COLUMN "provider_id" SET DATA TYPE TEXT,
ALTER COLUMN "updated_at" DROP DEFAULT;

-- CreateTable
CREATE TABLE "tbl_folders" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "parent_id" TEXT,
    "deleted_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "tbl_folders_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "tbl_folders_parent_id_idx" ON "tbl_folders"("parent_id");

-- CreateIndex
CREATE INDEX "tbl_folders_deleted_at_idx" ON "tbl_folders"("deleted_at");

-- CreateIndex
CREATE INDEX "tbl_files_folder_id_idx" ON "tbl_files"("folder_id");

-- AddForeignKey
ALTER TABLE "tbl_folders" ADD CONSTRAINT "tbl_folders_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "tbl_folders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tbl_files" ADD CONSTRAINT "tbl_files_folder_id_fkey" FOREIGN KEY ("folder_id") REFERENCES "tbl_folders"("id") ON DELETE SET NULL ON UPDATE CASCADE;
