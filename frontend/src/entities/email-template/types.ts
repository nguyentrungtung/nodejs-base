export interface EmailTemplateCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isSystem: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TemplateParam {
  id: string;
  templateId: string;
  paramKey: string;
  label: string;
  description: string | null;
  exampleValue: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface EmailTemplateSummary {
  id: string;
  name: string;
  slug: string;
  categoryId: string;
  category: EmailTemplateCategory;
  subject: string;
  layoutType: 'full' | 'container';
  isActive: boolean;
  paramCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface EmailTemplateDetail extends EmailTemplateSummary {
  bodyHtml: string;
  params: TemplateParam[];
}

export interface PaginatedTemplateList {
  items: EmailTemplateSummary[];
  total: number;
  page: number;
  size: number;
  totalPages: number;
}

export interface ListTemplatesQuery {
  search?: string;
  categoryId?: string;
  isActive?: boolean;
  includeInactive?: boolean;
  page?: number;
  size?: number;
}

export interface CreateEmailTemplateDto {
  name: string;
  categoryId: string;
  subject: string;
  bodyHtml: string;
  layoutType: 'full' | 'container';
  params?: UpdateParamDto[];
}

export interface UpdateEmailTemplateDto {
  name?: string;
  categoryId?: string;
  subject?: string;
  bodyHtml?: string;
  layoutType?: 'full' | 'container';
  isActive?: boolean;
  params?: UpdateParamDto[];
}

export interface UpdateParamDto {
  paramKey: string;
  label?: string;
  description?: string | null;
  exampleValue?: string | null;
  sortOrder?: number;
}

export interface CreateCategoryDto {
  name: string;
  description?: string | null;
}

export interface UpdateCategoryDto {
  name?: string;
  description?: string | null;
}
