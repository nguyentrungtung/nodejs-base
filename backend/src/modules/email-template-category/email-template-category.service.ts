import * as categoryRepo from './email-template-category.repository';
import { slugify } from '@common/utils/slug.util';
import { HttpException, NotFoundException } from '@common/exception';
import type { CreateCategoryDto, UpdateCategoryDto } from './email-template-category.schema';

export async function listCategories() {
  return categoryRepo.findAll();
}

export async function findCategoryById(id: string) {
  const category = await categoryRepo.findById(id);
  if (!category) throw new NotFoundException(`Category '${id}' not found`);
  return category;
}

export async function createCategory(dto: CreateCategoryDto) {
  const existing = await categoryRepo.findByName(dto.name);
  if (existing) {
    throw new HttpException(409, 'EMAIL_TEMPLATE_CATEGORY_NAME_EXISTS', 'Category name already exists');
  }

  const slug = slugify(dto.name);
  return categoryRepo.create({ name: dto.name, slug, description: dto.description ?? null });
}

export async function updateCategory(id: string, dto: UpdateCategoryDto) {
  const category = await categoryRepo.findById(id);
  if (!category) throw new NotFoundException(`Category '${id}' not found`);

  const updateData: { name?: string; slug?: string; description?: string | null } = {};

  if (dto.name && dto.name !== category.name) {
    const existing = await categoryRepo.findByName(dto.name);
    if (existing) {
      throw new HttpException(409, 'EMAIL_TEMPLATE_CATEGORY_NAME_EXISTS', 'Category name already exists');
    }
    updateData.name = dto.name;
    updateData.slug = slugify(dto.name);
  }

  if (dto.description !== undefined) {
    updateData.description = dto.description ?? null;
  }

  return categoryRepo.update(id, updateData);
}

export async function deleteCategory(id: string) {
  const category = await categoryRepo.findById(id);
  if (!category) throw new NotFoundException(`Category '${id}' not found`);

  if (category.isSystem) {
    throw new HttpException(422, 'CANNOT_DELETE_SYSTEM_CATEGORY', 'System categories cannot be deleted');
  }

  const templateCount = await categoryRepo.countTemplates(id);
  if (templateCount > 0) {
    throw new HttpException(422, 'CATEGORY_HAS_TEMPLATES', 'Cannot delete a category that has templates assigned to it');
  }

  await categoryRepo.deleteById(id);
}
