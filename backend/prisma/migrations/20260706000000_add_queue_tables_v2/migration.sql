-- AlterTable: add max_attempts and is_system to tbl_scheduled_jobs
ALTER TABLE "tbl_scheduled_jobs"
    ADD COLUMN "max_attempts" INTEGER NOT NULL DEFAULT 3,
    ADD COLUMN "is_system" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex: is_system on tbl_scheduled_jobs
CREATE INDEX "tbl_scheduled_jobs_is_system_idx" ON "tbl_scheduled_jobs"("is_system");

-- CreateTable: tbl_job_execution_logs
CREATE TABLE "tbl_job_execution_logs" (
    "id" TEXT NOT NULL,
    "scheduled_job_id" TEXT NOT NULL,
    "started_at" TIMESTAMPTZ NOT NULL,
    "finished_at" TIMESTAMPTZ,
    "duration_ms" INTEGER,
    "success" BOOLEAN NOT NULL,
    "error_message" TEXT,
    "triggered_by" TEXT NOT NULL DEFAULT 'scheduled',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tbl_job_execution_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex: primary access pattern (per-job history newest-first)
CREATE INDEX "tbl_job_execution_logs_scheduled_job_id_started_at_idx" ON "tbl_job_execution_logs"("scheduled_job_id", "started_at" DESC);

-- CreateIndex: pruning pass
CREATE INDEX "tbl_job_execution_logs_started_at_idx" ON "tbl_job_execution_logs"("started_at");

-- AddForeignKey: tbl_job_execution_logs -> tbl_scheduled_jobs (CASCADE)
ALTER TABLE "tbl_job_execution_logs"
    ADD CONSTRAINT "tbl_job_execution_logs_scheduled_job_id_fkey"
    FOREIGN KEY ("scheduled_job_id") REFERENCES "tbl_scheduled_jobs"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
