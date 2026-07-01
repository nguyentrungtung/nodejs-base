import { Request, Response, NextFunction } from 'express';
import * as categoryService from './email-template-category.service';
import { success } from '@common/utils/response.util';
import { validate } from '@common/middleware';
import { createCategorySchema, updateCategorySchema } from './email-template-category.schema';

export async function list(req: Request, res: Response, next: NextFunction) {
  try {
    const categories = await categoryService.listCategories();
    res.json(success(categories));
  } catch (err) {
    next(err);
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const dto = createCategorySchema.parse(req.body);
    const category = await categoryService.createCategory(dto);
    res.status(201).json(success(category));
  } catch (err) {
    next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const dto = updateCategorySchema.parse(req.body);
    const category = await categoryService.updateCategory(req.params['id']!, dto);
    res.json(success(category));
  } catch (err) {
    next(err);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    await categoryService.deleteCategory(req.params['id']!);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
