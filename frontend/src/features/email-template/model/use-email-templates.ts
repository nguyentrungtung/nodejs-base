import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  listTemplates,
  getTemplate,
  createTemplate,
  updateTemplate,
  deleteTemplate,
  toggleActive,
} from '../api/email-template.api';
import type {
  CreateEmailTemplateDto,
  UpdateEmailTemplateDto,
  ListTemplatesQuery,
} from '@entities/email-template/types';

const TEMPLATES_KEY = ['email-templates'] as const;
const templateKey = (id: string) => [...TEMPLATES_KEY, id] as const;

export function useEmailTemplates(query: ListTemplatesQuery = {}) {
  return useQuery({
    queryKey: [...TEMPLATES_KEY, query],
    queryFn: () => listTemplates(query),
    staleTime: 30_000,
  });
}

export function useEmailTemplate(id: string) {
  return useQuery({
    queryKey: templateKey(id),
    queryFn: () => getTemplate(id),
    enabled: !!id,
    staleTime: 30_000,
  });
}

export function useCreateEmailTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: CreateEmailTemplateDto) => createTemplate(dto),
    onSuccess: () => qc.invalidateQueries({ queryKey: TEMPLATES_KEY }),
  });
}

export function useUpdateEmailTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: UpdateEmailTemplateDto }) => updateTemplate(id, dto),
    onSuccess: (_data, { id }) => {
      qc.invalidateQueries({ queryKey: TEMPLATES_KEY });
      qc.invalidateQueries({ queryKey: templateKey(id) });
    },
  });
}

export function useDeleteEmailTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteTemplate(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: TEMPLATES_KEY }),
  });
}

export function useToggleEmailTemplateActive() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => toggleActive(id, isActive),
    onSuccess: (_data, { id }) => {
      qc.invalidateQueries({ queryKey: TEMPLATES_KEY });
      qc.invalidateQueries({ queryKey: templateKey(id) });
    },
  });
}
