-- CreateTable
CREATE TABLE "tbl_email_template_categories" (
    "id" TEXT NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "slug" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "is_system" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "tbl_email_template_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tbl_email_templates" (
    "id" TEXT NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "slug" VARCHAR(200) NOT NULL,
    "category_id" TEXT NOT NULL,
    "subject" VARCHAR(500) NOT NULL,
    "body_html" TEXT NOT NULL,
    "layout_type" VARCHAR(20) NOT NULL DEFAULT 'container',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by" TEXT,
    "updated_by" TEXT,
    "deleted_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "tbl_email_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tbl_email_template_params" (
    "id" TEXT NOT NULL,
    "template_id" TEXT NOT NULL,
    "param_key" VARCHAR(100) NOT NULL,
    "label" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "example_value" VARCHAR(500),
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "tbl_email_template_params_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tbl_email_template_categories_name_key" ON "tbl_email_template_categories"("name");

-- CreateIndex
CREATE UNIQUE INDEX "tbl_email_template_categories_slug_key" ON "tbl_email_template_categories"("slug");

-- CreateIndex
CREATE INDEX "tbl_email_template_categories_slug_idx" ON "tbl_email_template_categories"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "tbl_email_templates_name_key" ON "tbl_email_templates"("name");

-- CreateIndex
CREATE UNIQUE INDEX "tbl_email_templates_slug_key" ON "tbl_email_templates"("slug");

-- CreateIndex
CREATE INDEX "tbl_email_templates_slug_idx" ON "tbl_email_templates"("slug");

-- CreateIndex
CREATE INDEX "tbl_email_templates_category_id_idx" ON "tbl_email_templates"("category_id");

-- CreateIndex
CREATE INDEX "tbl_email_templates_is_active_idx" ON "tbl_email_templates"("is_active");

-- CreateIndex
CREATE INDEX "tbl_email_templates_deleted_at_idx" ON "tbl_email_templates"("deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "tbl_email_template_params_template_id_param_key_key" ON "tbl_email_template_params"("template_id", "param_key");

-- CreateIndex
CREATE INDEX "tbl_email_template_params_template_id_idx" ON "tbl_email_template_params"("template_id");

-- AddForeignKey
ALTER TABLE "tbl_email_templates" ADD CONSTRAINT "tbl_email_templates_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "tbl_email_template_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tbl_email_template_params" ADD CONSTRAINT "tbl_email_template_params_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "tbl_email_templates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

