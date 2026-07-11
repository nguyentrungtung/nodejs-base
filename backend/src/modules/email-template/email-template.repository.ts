import { prisma } from '@common/db/prisma';
import type {
  EmailTemplateDetail,
  EmailTemplateSummary,
  EmailTemplateParam,
  ListTemplatesQuery,
  UpdateParamDto,
} from './email-template.types';
import { getSkip } from '@common/utils/pagination.util';
import type { PaginatedResult } from '@common/utils/pagination.util';

function mapParam(p: {
  id: string;
  templateId: string;
  paramKey: string;
  label: string;
  description: string | null;
  exampleValue: string | null;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}): EmailTemplateParam {
  return {
    id: p.id,
    templateId: p.templateId,
    paramKey: p.paramKey,
    label: p.label,
    description: p.description,
    exampleValue: p.exampleValue,
    sortOrder: p.sortOrder,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

function mapSummary(row: {
  id: string;
  name: string;
  slug: string;
  categoryId: string;
  subject: string;
  layoutType: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  category: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    isSystem: boolean;
    createdAt: Date;
    updatedAt: Date;
  };
  _count: { params: number };
}): EmailTemplateSummary {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    categoryId: row.categoryId,
    category: row.category,
    subject: row.subject,
    layoutType: row.layoutType as 'full' | 'container',
    isActive: row.isActive,
    paramCount: row._count.params,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function mapDetail(row: {
  id: string;
  name: string;
  slug: string;
  categoryId: string;
  subject: string;
  bodyHtml: string;
  layoutType: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  category: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    isSystem: boolean;
    createdAt: Date;
    updatedAt: Date;
  };
  params: Array<{
    id: string;
    templateId: string;
    paramKey: string;
    label: string;
    description: string | null;
    exampleValue: string | null;
    sortOrder: number;
    createdAt: Date;
    updatedAt: Date;
  }>;
  _count: { params: number };
}): EmailTemplateDetail {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    categoryId: row.categoryId,
    category: row.category,
    subject: row.subject,
    bodyHtml: row.bodyHtml,
    layoutType: row.layoutType as 'full' | 'container',
    isActive: row.isActive,
    paramCount: row._count.params,
    params: row.params.map(mapParam),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

const SUMMARY_SELECT = {
  id: true,
  name: true,
  slug: true,
  categoryId: true,
  subject: true,
  layoutType: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  category: true,
  _count: { select: { params: true } },
} as const;

const DETAIL_SELECT = {
  ...SUMMARY_SELECT,
  bodyHtml: true,
  params: { orderBy: { sortOrder: 'asc' as const } },
} as const;

export async function findAll(query: ListTemplatesQuery): Promise<PaginatedResult<EmailTemplateSummary>> {
  const where: Record<string, unknown> = { deletedAt: null };

  if (!query.includeInactive) {
    where['isActive'] = true;
  } else if (query.isActive !== undefined) {
    where['isActive'] = query.isActive;
  }

  if (query.categoryId) where['categoryId'] = query.categoryId;

  if (query.search) {
    where['OR'] = [
      { name: { contains: query.search, mode: 'insensitive' } },
      { subject: { contains: query.search, mode: 'insensitive' } },
    ];
  }

  const [items, total] = await Promise.all([
    prisma.emailTemplate.findMany({
      where,
      select: SUMMARY_SELECT,
      orderBy: { updatedAt: 'desc' },
      skip: getSkip({ page: query.page, size: query.size }),
      take: query.size,
    }),
    prisma.emailTemplate.count({ where }),
  ]);

  return {
    items: items.map(mapSummary),
    total,
    page: query.page,
    size: query.size,
    totalPages: Math.ceil(total / query.size),
  };
}

export async function findById(id: string): Promise<EmailTemplateDetail | null> {
  const row = await prisma.emailTemplate.findUnique({
    where: { id, deletedAt: null },
    select: DETAIL_SELECT,
  });
  return row ? mapDetail(row) : null;
}

export async function findByName(name: string): Promise<{ id: string } | null> {
  return prisma.emailTemplate.findUnique({ where: { name, deletedAt: null }, select: { id: true } });
}

export async function create(data: {
  name: string;
  slug: string;
  categoryId: string;
  subject: string;
  bodyHtml: string;
  layoutType: string;
  createdBy?: string;
}): Promise<EmailTemplateDetail> {
  const row = await prisma.emailTemplate.create({
    data,
    select: DETAIL_SELECT,
  });
  return mapDetail(row);
}

export async function update(
  id: string,
  data: {
    name?: string;
    slug?: string;
    categoryId?: string;
    subject?: string;
    bodyHtml?: string;
    layoutType?: string;
    isActive?: boolean;
    updatedBy?: string;
  },
): Promise<EmailTemplateDetail> {
  const row = await prisma.emailTemplate.update({
    where: { id },
    data,
    select: DETAIL_SELECT,
  });
  return mapDetail(row);
}

export async function softDelete(id: string): Promise<void> {
  await prisma.emailTemplateParam.deleteMany({ where: { templateId: id } });
  await prisma.emailTemplate.update({ where: { id }, data: { deletedAt: new Date() } });
}

export async function toggleActive(id: string, isActive: boolean): Promise<EmailTemplateDetail> {
  const row = await prisma.emailTemplate.update({
    where: { id },
    data: { isActive },
    select: DETAIL_SELECT,
  });
  return mapDetail(row);
}

export async function syncParams(templateId: string, paramKeys: string[], paramMetadata: UpdateParamDto[]): Promise<void> {
  const metaMap = new Map(paramMetadata.map((p) => [p.paramKey, p]));

  // Upsert detected params
  for (let i = 0; i < paramKeys.length; i++) {
    const key = paramKeys[i]!;
    const meta = metaMap.get(key);
    await prisma.emailTemplateParam.upsert({
      where: { templateId_paramKey: { templateId, paramKey: key } },
      update: {
        ...(meta?.label !== undefined && { label: meta.label }),
        ...(meta?.description !== undefined && { description: meta.description }),
        ...(meta?.exampleValue !== undefined && { exampleValue: meta.exampleValue }),
        ...(meta?.sortOrder !== undefined && { sortOrder: meta.sortOrder }),
      },
      create: {
        templateId,
        paramKey: key,
        label: meta?.label ?? key,
        description: meta?.description ?? null,
        exampleValue: meta?.exampleValue ?? null,
        sortOrder: meta?.sortOrder ?? i,
      },
    });
  }

  // Remove stale params (keys no longer detected)
  await prisma.emailTemplateParam.deleteMany({
    where: { templateId, paramKey: { notIn: paramKeys } },
  });
}
