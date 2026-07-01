import * as emailTemplateRepo from './email-template.repository';
import { findCategoryById } from '../email-template-category/email-template-category.service';
import { slugify } from '@common/utils/slug.util';
import { HttpException, NotFoundException } from '@common/exception';
import { eventBus } from '@common/events/mitt-event-bus';
import type {
  ListTemplatesQuery,
  UpdateParamDto,
  PreviewResultDto,
} from './email-template.types';
import type {
  CreateEmailTemplateDto,
  UpdateEmailTemplateDto,
} from './email-template.schema';

const PARAM_REGEX = /\{\{([a-z][a-z0-9_]*)\}\}/g;

function sanitizeHtml(html: string): string {
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
    .replace(/\son\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]*)/gi, '')
    .replace(/href\s*=\s*["']?\s*javascript:[^"'\s>]*/gi, 'href="#"');
}

export function detectParams(subject: string, bodyHtml: string): string[] {
  const keys = new Set<string>();
  const combined = `${subject} ${bodyHtml}`;
  for (const match of combined.matchAll(PARAM_REGEX)) {
    if (match[1]) keys.add(match[1]);
  }
  return [...keys];
}

export function renderPreview(
  template: { subject: string; bodyHtml: string; layoutType: string },
  values: Record<string, string>,
): PreviewResultDto {
  const detectedKeys = detectParams(template.subject, template.bodyHtml);
  const warnings: string[] = [];

  let subject = template.subject;
  let html = template.bodyHtml;

  for (const key of detectedKeys) {
    const value = values[key] ?? '';
    if (!values[key]) warnings.push(`param '${key}' not supplied — rendered as empty string`);
    subject = subject.replaceAll(`{{${key}}}`, value);
    html = html.replaceAll(`{{${key}}}`, value);
  }

  const sanitized = sanitizeHtml(html);
  const renderedHtml =
    template.layoutType === 'container'
      ? `<div style="max-width:600px;margin:0 auto;padding:0 24px">${sanitized}</div>`
      : sanitized;

  return {
    renderedSubject: subject,
    renderedHtml,
    layoutType: template.layoutType as 'full' | 'container',
    warnings,
  };
}

export async function listEmailTemplates(query: ListTemplatesQuery) {
  return emailTemplateRepo.findAll(query);
}

export async function getEmailTemplateById(id: string) {
  const template = await emailTemplateRepo.findById(id);
  if (!template) throw new NotFoundException(`Email template '${id}' not found`);
  return template;
}

export async function createEmailTemplate(dto: CreateEmailTemplateDto, actorId: string) {
  await findCategoryById(dto.categoryId); // validates category exists

  const existing = await emailTemplateRepo.findByName(dto.name);
  if (existing) {
    throw new HttpException(409, 'EMAIL_TEMPLATE_NAME_EXISTS', 'Template name already exists');
  }

  const slug = slugify(dto.name);
  const sanitizedHtml = sanitizeHtml(dto.bodyHtml);

  const template = await emailTemplateRepo.create({
    name: dto.name,
    slug,
    categoryId: dto.categoryId,
    subject: dto.subject,
    bodyHtml: sanitizedHtml,
    layoutType: dto.layoutType,
    createdBy: actorId,
  });

  const paramKeys = detectParams(dto.subject, sanitizedHtml);
  await emailTemplateRepo.syncParams(template.id, paramKeys, dto.params ?? []);

  eventBus.emit('email-template.created', { templateId: template.id, slug: template.slug });

  return getEmailTemplateById(template.id);
}

export async function updateEmailTemplate(id: string, dto: UpdateEmailTemplateDto, actorId: string) {
  const current = await getEmailTemplateById(id);

  if (dto.categoryId) await findCategoryById(dto.categoryId);

  if (dto.name && dto.name !== current.name) {
    const existing = await emailTemplateRepo.findByName(dto.name);
    if (existing) {
      throw new HttpException(409, 'EMAIL_TEMPLATE_NAME_EXISTS', 'Template name already exists');
    }
  }

  const updateData: Parameters<typeof emailTemplateRepo.update>[1] = {
    updatedBy: actorId,
  };

  if (dto.name !== undefined) {
    updateData.name = dto.name;
    updateData.slug = slugify(dto.name);
  }
  if (dto.categoryId !== undefined) updateData.categoryId = dto.categoryId;
  if (dto.subject !== undefined) updateData.subject = dto.subject;
  if (dto.bodyHtml !== undefined) updateData.bodyHtml = sanitizeHtml(dto.bodyHtml);
  if (dto.layoutType !== undefined) updateData.layoutType = dto.layoutType;
  if (dto.isActive !== undefined) updateData.isActive = dto.isActive;

  await emailTemplateRepo.update(id, updateData);

  const newSubject = dto.subject ?? current.subject;
  const newBody = dto.bodyHtml ? sanitizeHtml(dto.bodyHtml) : current.bodyHtml;
  const paramKeys = detectParams(newSubject, newBody);
  await emailTemplateRepo.syncParams(id, paramKeys, dto.params ?? []);

  eventBus.emit('email-template.updated', { templateId: id, slug: current.slug });

  return getEmailTemplateById(id);
}

export async function deleteEmailTemplate(id: string) {
  const template = await getEmailTemplateById(id);
  await emailTemplateRepo.softDelete(id);
  eventBus.emit('email-template.deleted', { templateId: id, slug: template.slug });
}

export async function toggleEmailTemplateActive(id: string, isActive: boolean) {
  await getEmailTemplateById(id); // validates exists
  return emailTemplateRepo.toggleActive(id, isActive);
}

export async function previewEmailTemplate(id: string, params: Record<string, string>) {
  const template = await getEmailTemplateById(id);
  return renderPreview(template, params);
}
