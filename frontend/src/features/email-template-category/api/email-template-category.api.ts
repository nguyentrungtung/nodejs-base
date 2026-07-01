import { apiClient } from '@shared/api/client';
import type { EmailTemplateCategory, CreateCategoryDto, UpdateCategoryDto } from '@entities/email-template/types';

interface ApiResponse<T> {
  success: boolean;
  data: T;
}

export async function listCategories(): Promise<EmailTemplateCategory[]> {
  const res = await apiClient.get<ApiResponse<EmailTemplateCategory[]>>('/api/v1/email-template-categories');
  return res.data.data;
}

export async function createCategory(dto: CreateCategoryDto): Promise<EmailTemplateCategory> {
  const res = await apiClient.post<ApiResponse<EmailTemplateCategory>>('/api/v1/email-template-categories', dto);
  return res.data.data;
}

export async function updateCategory(id: string, dto: UpdateCategoryDto): Promise<EmailTemplateCategory> {
  const res = await apiClient.put<ApiResponse<EmailTemplateCategory>>(`/api/v1/email-template-categories/${id}`, dto);
  return res.data.data;
}

export async function deleteCategory(id: string): Promise<void> {
  await apiClient.delete(`/api/v1/email-template-categories/${id}`);
}
