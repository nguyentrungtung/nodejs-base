import { prisma } from '@common/db/prisma';
import type { CategorySummary } from './email-template-category.types';

function mapCategory(raw: {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isSystem: boolean;
  createdAt: Date;
  updatedAt: Date;
}): CategorySummary {
  return {
    id: raw.id,
    name: raw.name,
    slug: raw.slug,
    description: raw.description,
    isSystem: raw.isSystem,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

export async function findAll(): Promise<CategorySummary[]> {
  const rows = await prisma.emailTemplateCategory.findMany({ orderBy: { name: 'asc' } });
  return rows.map(mapCategory);
}

export async function findById(id: string): Promise<CategorySummary | null> {
  const row = await prisma.emailTemplateCategory.findUnique({ where: { id } });
  return row ? mapCategory(row) : null;
}

export async function findBySlug(slug: string): Promise<CategorySummary | null> {
  const row = await prisma.emailTemplateCategory.findUnique({ where: { slug } });
  return row ? mapCategory(row) : null;
}

export async function findByName(name: string): Promise<CategorySummary | null> {
  const row = await prisma.emailTemplateCategory.findUnique({ where: { name } });
  return row ? mapCategory(row) : null;
}

export async function create(data: {
  name: string;
  slug: string;
  description?: string | null;
}): Promise<CategorySummary> {
  const row = await prisma.emailTemplateCategory.create({ data });
  return mapCategory(row);
}

export async function update(
  id: string,
  data: { name?: string; slug?: string; description?: string | null },
): Promise<CategorySummary> {
  const row = await prisma.emailTemplateCategory.update({ where: { id }, data });
  return mapCategory(row);
}

export async function deleteById(id: string): Promise<void> {
  await prisma.emailTemplateCategory.delete({ where: { id } });
}

export async function countTemplates(categoryId: string): Promise<number> {
  return prisma.emailTemplate.count({ where: { categoryId, deletedAt: null } });
}
