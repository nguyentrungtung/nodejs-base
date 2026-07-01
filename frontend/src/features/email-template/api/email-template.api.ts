import { apiClient } from '@shared/api/client';
import type {
  EmailTemplateSummary,
  EmailTemplateDetail,
  CreateEmailTemplateDto,
  UpdateEmailTemplateDto,
  ListTemplatesQuery,
} from '@entities/email-template/types';

interface ApiResponse<T> {
  success: boolean;
  data: T;
  meta?: { page: number; size: number; total: number };
}

interface PaginatedData {
  items: EmailTemplateSummary[];
  total: number;
  page: number;
  size: number;
  totalPages: number;
}

export async function listTemplates(query: ListTemplatesQuery = {}): Promise<PaginatedData> {
  const params = new URLSearchParams();
  if (query.search) params.set('search', query.search);
  if (query.categoryId) params.set('categoryId', query.categoryId);
  if (query.isActive !== undefined) params.set('isActive', String(query.isActive));
  if (query.includeInactive) params.set('includeInactive', 'true');
  if (query.page) params.set('page', String(query.page));
  if (query.size) params.set('size', String(query.size));

  const res = await apiClient.get<ApiResponse<EmailTemplateSummary[]>>(`/api/v1/email-templates?${params}`);
  return {
    items: res.data.data,
    total: res.data.meta?.total ?? 0,
    page: res.data.meta?.page ?? 1,
    size: res.data.meta?.size ?? 20,
    totalPages: Math.ceil((res.data.meta?.total ?? 0) / (res.data.meta?.size ?? 20)),
  };
}

export async function getTemplate(id: string): Promise<EmailTemplateDetail> {
  const res = await apiClient.get<ApiResponse<EmailTemplateDetail>>(`/api/v1/email-templates/${id}`);
  return res.data.data;
}

export async function createTemplate(dto: CreateEmailTemplateDto): Promise<EmailTemplateDetail> {
  const res = await apiClient.post<ApiResponse<EmailTemplateDetail>>('/api/v1/email-templates', dto);
  return res.data.data;
}

export async function updateTemplate(id: string, dto: UpdateEmailTemplateDto): Promise<EmailTemplateDetail> {
  const res = await apiClient.put<ApiResponse<EmailTemplateDetail>>(`/api/v1/email-templates/${id}`, dto);
  return res.data.data;
}

export async function deleteTemplate(id: string): Promise<void> {
  await apiClient.delete(`/api/v1/email-templates/${id}`);
}

export async function toggleActive(id: string, isActive: boolean): Promise<EmailTemplateDetail> {
  const res = await apiClient.patch<ApiResponse<EmailTemplateDetail>>(
    `/api/v1/email-templates/${id}/toggle-active`,
    { isActive },
  );
  return res.data.data;
}

export async function previewTemplate(
  id: string,
  params: Record<string, string>,
): Promise<{ renderedSubject: string; renderedHtml: string; layoutType: string; warnings: string[] }> {
  const res = await apiClient.post<ApiResponse<{ renderedSubject: string; renderedHtml: string; layoutType: string; warnings: string[] }>>(
    `/api/v1/email-templates/${id}/preview`,
    { params },
  );
  return res.data.data;
}
