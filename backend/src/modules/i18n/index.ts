import { i18next } from './i18n.middleware';

export function t(key: string, options?: Record<string, unknown>): string {
  return i18next.t(key, options) as string;
}
