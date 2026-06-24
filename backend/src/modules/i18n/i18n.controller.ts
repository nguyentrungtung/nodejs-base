import { Request, Response, NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import { success } from '@common/utils/response.util';
import { NotFoundException } from '@common/exception';

const SUPPORTED_LOCALES = ['en', 'vi', 'fr'];

export async function getLocale(req: Request, res: Response, next: NextFunction) {
  try {
    const lang = req.params.lang;
    if (!SUPPORTED_LOCALES.includes(lang)) {
      throw new NotFoundException(`Locale '${lang}' not found`);
    }
    const filePath = path.join(__dirname, '../../locales', `${lang}.json`);
    if (!fs.existsSync(filePath)) {
      throw new NotFoundException(`Locale '${lang}' not found`);
    }
    const content = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    res.json(content);
  } catch (e) { next(e); }
}
