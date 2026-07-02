-- CreateTable: tbl_scheduled_jobs
CREATE TABLE "tbl_scheduled_jobs" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "display_name" TEXT NOT NULL,
    "cron_expression" TEXT NOT NULL,
    "queue_name" TEXT NOT NULL,
    "job_name" TEXT NOT NULL,
    "job_data" JSONB NOT NULL DEFAULT '{}',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "description" TEXT,
    "last_run_at" TIMESTAMPTZ,
    "last_run_success" BOOLEAN,
    "last_run_error" TEXT,
    "next_run_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,
    "created_by" TEXT,
    "updated_by" TEXT,

    CONSTRAINT "tbl_scheduled_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable: tbl_job_reports
CREATE TABLE "tbl_job_reports" (
    "id" TEXT NOT NULL,
    "report_type" TEXT NOT NULL,
    "report_date" DATE NOT NULL,
    "payload" JSONB NOT NULL,
    "file_url" TEXT,
    "email_sent" BOOLEAN NOT NULL DEFAULT false,
    "email_sent_at" TIMESTAMPTZ,
    "generated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "generated_by" TEXT NOT NULL,
    "error" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "tbl_job_reports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tbl_scheduled_jobs_name_key" ON "tbl_scheduled_jobs"("name");
CREATE INDEX "tbl_scheduled_jobs_enabled_idx" ON "tbl_scheduled_jobs"("enabled");
CREATE INDEX "tbl_scheduled_jobs_queue_name_idx" ON "tbl_scheduled_jobs"("queue_name");
CREATE INDEX "tbl_job_reports_report_type_report_date_idx" ON "tbl_job_reports"("report_type", "report_date");
CREATE INDEX "tbl_job_reports_report_date_idx" ON "tbl_job_reports"("report_date");
