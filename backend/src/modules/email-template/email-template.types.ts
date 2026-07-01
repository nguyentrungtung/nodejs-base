import type { CategorySummary } from '../email-template-category/email-template-category.types';

export type LayoutType = 'full' | 'container';

export interface EmailTemplateParam {
  id: string;
  templateId: string;
  paramKey: string;
  label: string;
  description: string | null;
  exampleValue: string | null;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface EmailTemplateSummary {
  id: string;
  name: string;
  slug: string;
  categoryId: string;
  category: CategorySummary;
  subject: string;
  layoutType: LayoutType;
  isActive: boolean;
  paramCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface EmailTemplateDetail extends EmailTemplateSummary {
  bodyHtml: string;
  params: EmailTemplateParam[];
}

export interface UpdateParamDto {
  paramKey: string;
  label?: string;
  description?: string | null;
  exampleValue?: string | null;
  sortOrder?: number;
}

export interface PreviewResultDto {
  renderedSubject: string;
  renderedHtml: string;
  layoutType: LayoutType;
  warnings: string[];
}

export interface ListTemplatesQuery {
  search?: string;
  categoryId?: string;
  isActive?: boolean;
  includeInactive?: boolean;
  page: number;
  size: number;
}
